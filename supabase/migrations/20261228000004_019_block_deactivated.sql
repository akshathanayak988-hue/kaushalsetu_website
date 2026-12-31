-- Deactivated accounts cannot create or change public content, apply, or read applicant data.
CREATE OR REPLACE FUNCTION public.is_active_user() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_active = false) $$;
REVOKE EXECUTE ON FUNCTION public.is_active_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['companies','jobs','courses','applications','enrollments'] LOOP
    EXECUTE format('CREATE POLICY active_insert ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_active_user())', t);
    EXECUTE format('CREATE POLICY active_update ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_active_user())', t);
  END LOOP;
END $$;
CREATE POLICY active_employer_read ON public.applications AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_active_user() OR candidate_id = auth.uid());
