-- Public "share a job" form for local employers (no account). Staff review each one before it becomes a listing.
CREATE TABLE IF NOT EXISTS public.job_submissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_name text NOT NULL CHECK (char_length(business_name) BETWEEN 2 AND 120),
  contact_name text CHECK (contact_name IS NULL OR char_length(contact_name) <= 100),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^[+0-9 ()-]{10,15}$'),
  contact_email text CHECK (contact_email IS NULL OR contact_email ~ '^[^@\s]+@[^@\s]+$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 150),
  description text NOT NULL CHECK (char_length(description) BETWEEN 20 AND 3000),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  job_type text NOT NULL DEFAULT 'full-time' CHECK (job_type IN ('full-time','part-time','internship','contract')),
  salary_min integer CHECK (salary_min IS NULL OR salary_min BETWEEN 0 AND 1000000),
  salary_max integer CHECK (salary_max IS NULL OR salary_max BETWEEN 0 AND 1000000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.job_submissions ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.job_submissions TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.job_submissions TO authenticated;
DROP POLICY IF EXISTS "job_submissions_insert" ON public.job_submissions;
DROP POLICY IF EXISTS "job_submissions_admin_all" ON public.job_submissions;
-- anyone can submit, but only as 'pending'
CREATE POLICY "job_submissions_insert" ON public.job_submissions FOR INSERT TO anon, authenticated WITH CHECK (status = 'pending');
CREATE POLICY "job_submissions_admin_all" ON public.job_submissions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
