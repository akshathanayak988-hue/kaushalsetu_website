-- SECURITY FIX: profiles was readable by EVERYONE (including signed-out visitors holding the public anon key),
-- exposing every user's name, email, phone, city, age and preferences. Restrict it.
DROP POLICY IF EXISTS "profiles_select_own_or_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_applicant_of_my_jobs" ON public.profiles;

-- 1. you can read your own row
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
-- 2. admins can read all
CREATE POLICY "profiles_select_admin" ON public.profiles FOR SELECT TO authenticated USING (public.is_admin());
-- 3. an employer can read the profile of someone who applied to one of THEIR jobs
CREATE POLICY "profiles_select_applicant_of_my_jobs" ON public.profiles FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id JOIN public.companies c ON c.id = j.company_id
          WHERE a.candidate_id = profiles.id AND c.owner_id = auth.uid()));

REVOKE ALL ON public.profiles FROM anon;

-- Public counters for the home page without exposing rows.
CREATE OR REPLACE FUNCTION public.public_stats() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('candidates', (SELECT count(*) FROM profiles WHERE role = 'candidate'));
$$;
REVOKE ALL ON FUNCTION public.public_stats() FROM public;
GRANT EXECUTE ON FUNCTION public.public_stats() TO anon, authenticated;
