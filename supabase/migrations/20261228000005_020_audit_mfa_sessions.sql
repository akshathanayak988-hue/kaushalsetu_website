-- 1. Audit log: written only by triggers; nobody using the app can change or remove it.
CREATE TABLE public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor uuid, action text NOT NULL, table_name text NOT NULL, row_id text, changed text[]
);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.audit_log FROM anon, authenticated, service_role;
GRANT SELECT ON public.audit_log TO authenticated, service_role;
CREATE POLICY audit_admin_read ON public.audit_log FOR SELECT TO authenticated USING (public.is_admin());

CREATE FUNCTION public.audit_block_change() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'The audit log cannot be changed'; END $$;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE OR TRUNCATE ON public.audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.audit_block_change();

CREATE FUNCTION public.audit_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
        n jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
BEGIN
  -- admin actions, plus every change of a user's role (even from the Supabase dashboard)
  IF public.is_admin() OR (TG_TABLE_NAME = 'profiles' AND TG_OP = 'UPDATE' AND o->>'role' IS DISTINCT FROM n->>'role') THEN
    INSERT INTO audit_log (actor, action, table_name, row_id, changed)
    VALUES (auth.uid(), TG_OP, TG_TABLE_NAME, COALESCE(n->>'id', o->>'id'),
      CASE WHEN TG_OP = 'UPDATE' THEN ARRAY(SELECT key FROM jsonb_each(n) WHERE value IS DISTINCT FROM o->key) END);
  END IF;
  RETURN NULL;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','companies','jobs','courses','learning_resources','schemes','skills'] LOOP
    EXECUTE format('CREATE TRIGGER trg_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_write()', t);
  END LOOP;
END $$;

-- 2. Two-step login for admins: once an admin has set it up, admin rights need the code.
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
     AND (COALESCE(auth.jwt()->>'aal', '') = 'aal2'
          OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = auth.uid() AND f.status = 'verified'))
$$;
ALTER POLICY skills_admin_write ON public.skills USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. A person can list their own logged-in devices.
CREATE FUNCTION public.my_sessions() RETURNS TABLE (user_agent text, signed_in timestamptz, last_active timestamptz, is_current boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.user_agent, s.created_at, COALESCE(s.refreshed_at AT TIME ZONE 'UTC', s.updated_at), s.id::text = auth.jwt()->>'session_id'
  FROM auth.sessions s WHERE s.user_id = auth.uid() ORDER BY 3 DESC
$$;
REVOKE EXECUTE ON FUNCTION public.my_sessions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_sessions() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_write(), public.audit_block_change() FROM PUBLIC, anon, authenticated;
