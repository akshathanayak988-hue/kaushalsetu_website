-- Security audit fixes (applied to the live project on 2026-12-28).
DROP POLICY IF EXISTS profiles_delete_own ON public.profiles;
CREATE OR REPLACE FUNCTION public.protect_profile_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  IF NEW.role = 'admin' THEN NEW.role := 'candidate'; END IF;
  NEW.is_verified := false; NEW.is_active := true;
  NEW.email := (SELECT email FROM auth.users WHERE id = NEW.id);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_insert ON public.profiles;
CREATE TRIGGER trg_protect_profile_insert BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_insert();

CREATE OR REPLACE FUNCTION public.protect_profile_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.role := OLD.role; NEW.is_verified := OLD.is_verified; NEW.is_active := OLD.is_active; NEW.email := OLD.email;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.protect_application_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.status := 'applied'; NEW.applied_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_application_insert ON public.applications;
CREATE TRIGGER trg_protect_application_insert BEFORE INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.protect_application_insert();

CREATE OR REPLACE FUNCTION public.protect_enrollment_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.certificate_url := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_enrollment_insert ON public.enrollments;
CREATE TRIGGER trg_protect_enrollment_insert BEFORE INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.protect_enrollment_insert();

ALTER POLICY ks_resumes_employer_read ON storage.objects USING (
  bucket_id = 'resumes' AND EXISTS (
    SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id JOIN public.companies c ON c.id = j.company_id
    WHERE a.resume_url = objects.name AND c.owner_id = auth.uid()
      AND (storage.foldername(objects.name))[1] = a.candidate_id::text));

ALTER POLICY jobs_select_open ON public.jobs USING (
  (status = 'open' AND (company_id IS NULL OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = jobs.company_id AND c.is_approved)))
  OR auth.uid() = (SELECT c.owner_id FROM public.companies c WHERE c.id = jobs.company_id));
CREATE OR REPLACE FUNCTION public.protect_job_source() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.source := 'employer'; NEW.company_name := NULL; NEW.external_id := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_job_source ON public.jobs;
CREATE TRIGGER trg_protect_job_source BEFORE INSERT OR UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.protect_job_source();

REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_profile_insert(), public.protect_application_insert(), public.protect_enrollment_insert(), public.protect_job_source() FROM PUBLIC, anon, authenticated;
