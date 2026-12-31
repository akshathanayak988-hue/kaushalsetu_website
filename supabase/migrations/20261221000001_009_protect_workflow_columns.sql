-- SECURITY: stop users editing columns they must not control.
-- applications: candidates could set their own status ("hired"); companies could rewrite everything.
-- companies:    a company could approve itself.
-- enrollments:  a learner could grant themselves a certificate.
-- courses:      any trainer could edit or delete any other trainer's course.
-- Rows are still protected by RLS; these triggers protect individual COLUMNS. Service role / SQL editor (auth.uid() is null) is unaffected.

CREATE OR REPLACE FUNCTION public.protect_application_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.job_id := OLD.job_id; NEW.candidate_id := OLD.candidate_id; NEW.applied_at := OLD.applied_at; NEW.match_score := OLD.match_score;
  IF auth.uid() = OLD.candidate_id THEN
    NEW.status := OLD.status;                                   -- candidate: may edit cover note / resume only
  ELSE
    NEW.resume_url := OLD.resume_url; NEW.cover_note := OLD.cover_note;   -- employer: may change status only
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_application_update ON public.applications;
CREATE TRIGGER trg_protect_application_update BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.protect_application_update();

CREATE OR REPLACE FUNCTION public.protect_company_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.is_approved := false;
  ELSE NEW.is_approved := OLD.is_approved; NEW.owner_id := OLD.owner_id; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_company_approval ON public.companies;
CREATE TRIGGER trg_protect_company_approval BEFORE INSERT OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.protect_company_approval();

CREATE OR REPLACE FUNCTION public.protect_enrollment_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  NEW.course_id := OLD.course_id; NEW.candidate_id := OLD.candidate_id; NEW.enrolled_at := OLD.enrolled_at;
  IF auth.uid() = OLD.candidate_id THEN NEW.certificate_url := OLD.certificate_url; END IF;   -- only the trainer issues certificates
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_enrollment_update ON public.enrollments;
CREATE TRIGGER trg_protect_enrollment_update BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.protect_enrollment_update();

-- Trainers manage only their own courses; admins manage all.
DROP POLICY IF EXISTS "courses_staff_write" ON public.courses;
DROP POLICY IF EXISTS "courses_insert_trainer" ON public.courses;
DROP POLICY IF EXISTS "courses_update_owner" ON public.courses;
DROP POLICY IF EXISTS "courses_delete_owner" ON public.courses;
CREATE POLICY "courses_insert_trainer" ON public.courses FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR (trainer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'trainer')));
CREATE POLICY "courses_update_owner" ON public.courses FOR UPDATE TO authenticated
  USING (public.is_admin() OR trainer_id = auth.uid()) WITH CHECK (public.is_admin() OR trainer_id = auth.uid());
CREATE POLICY "courses_delete_owner" ON public.courses FOR DELETE TO authenticated
  USING (public.is_admin() OR trainer_id = auth.uid());
