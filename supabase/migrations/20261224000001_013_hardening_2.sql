-- 013: second hardening pass
--  1. company private fields (GST, webhook, API key hash) move to a table only the owner and admins can read
--  2. per-network rate limits on the three public forms (contact, share-a-job, error log)
--  3. internal trigger functions can no longer be called through the API; anon loses write grants it never needed
--  4. daily cap on AI analyses (per user and for the whole site)

-- ---------------------------------------------------------------- 1. company_private
CREATE TABLE IF NOT EXISTS public.company_private (
  company_id   uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  gst_number   text CHECK (gst_number IS NULL OR char_length(gst_number) <= 20),
  webhook_url  text CHECK (webhook_url IS NULL OR (char_length(webhook_url) <= 500 AND webhook_url ~* '^https?://')),
  api_key_hash text,
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.company_private ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_private FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_private TO authenticated;

DROP POLICY IF EXISTS "company_private_owner_or_admin" ON public.company_private;
CREATE POLICY "company_private_owner_or_admin" ON public.company_private FOR ALL TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid())))
  WITH CHECK (public.is_admin() OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid())));

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='companies' AND column_name='gst_number') THEN
    INSERT INTO public.company_private (company_id, gst_number, webhook_url, api_key_hash)
      SELECT id, NULLIF(gst_number,''), NULLIF(webhook_url,''), api_key_hash FROM public.companies
      WHERE COALESCE(gst_number,'') <> '' OR COALESCE(webhook_url,'') <> '' OR api_key_hash IS NOT NULL
      ON CONFLICT (company_id) DO NOTHING;
    ALTER TABLE public.companies DROP COLUMN gst_number, DROP COLUMN webhook_url, DROP COLUMN api_key_hash;
  END IF;
END $$;

-- ---------------------------------------------------------------- 2. rate limits on public forms
CREATE TABLE IF NOT EXISTS public.public_insert_log (
  id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tbl text NOT NULL,
  ip  text NOT NULL,
  at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_public_insert_log_lookup ON public.public_insert_log (tbl, ip, at);
ALTER TABLE public.public_insert_log ENABLE ROW LEVEL SECURITY;   -- no policies: nobody reads it through the API
REVOKE ALL ON public.public_insert_log FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.limit_public_inserts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  hdrs text := NULLIF(current_setting('request.headers', true), '');
  h json; client_ip text; per_ip int; total int; lim_ip int; lim_all int;
BEGIN
  IF hdrs IS NULL THEN RETURN NEW; END IF;       -- not an API request (SQL editor, migrations): no limit
  h := hdrs::json;
  client_ip := COALESCE(NULLIF(trim(h->>'cf-connecting-ip'), ''), NULLIF(trim(h->>'x-real-ip'), ''),
                 NULLIF(trim(split_part(COALESCE(h->>'x-forwarded-for', ''), ',', 1)), ''), 'unknown');
  IF TG_TABLE_NAME = 'contact_messages' THEN lim_ip := 5;  lim_all := 100;
  ELSIF TG_TABLE_NAME = 'job_submissions' THEN lim_ip := 5;  lim_all := 60;
  ELSE lim_ip := 60; lim_all := 1000; END IF;     -- client_errors
  SELECT count(*) FILTER (WHERE l.ip = client_ip), count(*) INTO per_ip, total
    FROM public.public_insert_log l WHERE l.tbl = TG_TABLE_NAME AND l.at > now() - interval '1 hour';
  IF per_ip >= lim_ip OR total >= lim_all THEN
    RAISE EXCEPTION 'Too many submissions right now. Please try again in an hour.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.public_insert_log (tbl, ip) VALUES (TG_TABLE_NAME, client_ip);
  IF random() < 0.02 THEN DELETE FROM public.public_insert_log WHERE at < now() - interval '2 days'; END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_limit_contact ON public.contact_messages;
CREATE TRIGGER trg_limit_contact BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.limit_public_inserts();
DROP TRIGGER IF EXISTS trg_limit_submissions ON public.job_submissions;
CREATE TRIGGER trg_limit_submissions BEFORE INSERT ON public.job_submissions FOR EACH ROW EXECUTE FUNCTION public.limit_public_inserts();
DROP TRIGGER IF EXISTS trg_limit_client_errors ON public.client_errors;
CREATE TRIGGER trg_limit_client_errors BEFORE INSERT ON public.client_errors FOR EACH ROW EXECUTE FUNCTION public.limit_public_inserts();

-- ---------------------------------------------------------------- 3. function and table grants
REVOKE EXECUTE ON FUNCTION public.limit_public_inserts()      FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user()           FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_application_update() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_company_approval()   FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_enrollment_update()  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_profile_role()       FROM PUBLIC, anon, authenticated;
-- is_admin() is used inside row-level-security rules, so signed-in users keep it (it only answers about themselves)
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- signed-out visitors: read-only on the public catalogue, insert-only on the three forms, nothing else
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.companies, public.courses, public.job_sources, public.jobs, public.learning_resources, public.schemes, public.skills TO anon;
GRANT INSERT ON public.client_errors, public.contact_messages, public.job_submissions TO anon;

-- ---------------------------------------------------------------- 4. AI daily cap
CREATE TABLE IF NOT EXISTS public.ai_usage (
  day     date NOT NULL,
  user_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',   -- the all-zero id is the whole-site counter
  calls   int  NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ai_take_slot(p_user uuid, p_user_cap int, p_total_cap int) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d date := (now() AT TIME ZONE 'Asia/Kolkata')::date; nil uuid := '00000000-0000-0000-0000-000000000000'; tot int; mine int;
BEGIN
  INSERT INTO ai_usage (day, user_id, calls) VALUES (d, nil, 0) ON CONFLICT DO NOTHING;
  SELECT calls INTO tot FROM ai_usage WHERE day = d AND user_id = nil FOR UPDATE;
  IF tot >= p_total_cap THEN RETURN 'site'; END IF;
  INSERT INTO ai_usage (day, user_id, calls) VALUES (d, p_user, 0) ON CONFLICT DO NOTHING;
  SELECT calls INTO mine FROM ai_usage WHERE day = d AND user_id = p_user FOR UPDATE;
  IF mine >= p_user_cap THEN RETURN 'user'; END IF;
  UPDATE ai_usage SET calls = calls + 1 WHERE day = d AND user_id IN (nil, p_user);
  IF random() < 0.05 THEN DELETE FROM ai_usage WHERE day < d - 30; END IF;
  RETURN 'ok';
END $$;
REVOKE EXECUTE ON FUNCTION public.ai_take_slot(uuid, int, int) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.ai_take_slot(uuid, int, int) TO service_role;
