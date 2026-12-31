-- Contact form email delivery. Safe to run while the old form is still live.
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS subject text CHECK (char_length(subject) <= 150),
  ADD COLUMN IF NOT EXISTS category text CHECK (char_length(category) <= 60),
  ADD COLUMN IF NOT EXISTS ip_hash text,
  ADD COLUMN IF NOT EXISTS email_status text CHECK (email_status IN ('pending','accepted','failed')),
  ADD COLUMN IF NOT EXISTS email_id text;

-- The Edge Function does its own per-visitor limit; the old trigger would see only the server's address.
DROP TRIGGER IF EXISTS trg_limit_contact ON public.contact_messages;
CREATE TRIGGER trg_limit_contact BEFORE INSERT ON public.contact_messages
  FOR EACH ROW WHEN (current_user <> 'service_role') EXECUTE FUNCTION public.limit_public_inserts();

CREATE OR REPLACE FUNCTION public.contact_submit(p_name text, p_email text, p_subject text, p_category text, p_message text, p_ip_hash text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.contact_messages;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('contact_submit'));   -- parallel requests cannot slip past the limits
  IF EXISTS (SELECT 1 FROM contact_messages WHERE lower(email) = lower(p_email) AND message = p_message
             AND email_status = 'accepted' AND created_at > now() - interval '1 day') THEN
    RETURN json_build_object('result', 'duplicate');
  END IF;
  -- 5 per hour per network or email address; 80 per day for the whole site (Resend free allows 100)
  IF (SELECT count(*) FROM contact_messages WHERE (ip_hash = p_ip_hash OR lower(email) = lower(p_email)) AND created_at > now() - interval '1 hour') >= 5
     OR (SELECT count(*) FROM contact_messages WHERE created_at > now() - interval '1 day') >= 80 THEN
    RETURN json_build_object('result', 'rate');
  END IF;
  INSERT INTO contact_messages (name, email, subject, category, message, ip_hash, email_status)
    VALUES (p_name, p_email, p_subject, p_category, p_message, p_ip_hash, 'pending') RETURNING * INTO r;
  RETURN json_build_object('result', 'ok', 'id', r.id, 'createdAt', r.created_at);
END $$;
REVOKE EXECUTE ON FUNCTION public.contact_submit(text,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contact_submit(text,text,text,text,text,text) TO service_role;
