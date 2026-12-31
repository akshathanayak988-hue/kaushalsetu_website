-- ============================================================
-- 006: Full candidate profile, real job sources, verified learning catalogue
-- Idempotent: safe to run more than once.
-- ============================================================

-- ---------- profiles: optional age ----------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS age integer;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_age_range;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_age_range CHECK (age IS NULL OR (age BETWEEN 14 AND 90));

-- ---------- candidate_profiles: education, interests, resume, setup progress ----------
ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS institution text,
  ADD COLUMN IF NOT EXISTS qualification text,
  ADD COLUMN IF NOT EXISTS field_of_study text,
  ADD COLUMN IF NOT EXISTS study_status text,
  ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS learn_interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS desired_career text,
  ADD COLUMN IF NOT EXISTS resume_path text,
  ADD COLUMN IF NOT EXISTS resume_name text,
  ADD COLUMN IF NOT EXISTS setup_step integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS setup_completed boolean NOT NULL DEFAULT false;
ALTER TABLE public.candidate_profiles DROP CONSTRAINT IF EXISTS candidate_study_status_chk;
ALTER TABLE public.candidate_profiles ADD CONSTRAINT candidate_study_status_chk
  CHECK (study_status IS NULL OR study_status IN ('studying','completed'));

-- Existing candidates who already finished the old onboarding keep working as before.
UPDATE public.candidate_profiles cp SET setup_completed = true
WHERE cp.setup_completed = false
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = cp.user_id AND p.onboarding_completed = true AND p.created_at < now());
UPDATE public.candidate_profiles SET education_level = education WHERE education_level IS NULL AND education IS NOT NULL;

-- ---------- certifications (many per user) ----------
CREATE TABLE IF NOT EXISTS public.certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  issuer text,
  completed_on date,
  file_path text,
  file_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.certifications TO authenticated;
CREATE INDEX IF NOT EXISTS idx_certifications_user ON public.certifications(user_id);
DROP POLICY IF EXISTS "certifications_own" ON public.certifications;
CREATE POLICY "certifications_own" ON public.certifications FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ---------- cached profile analysis ----------
CREATE TABLE IF NOT EXISTS public.profile_analyses (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  engine text NOT NULL CHECK (engine IN ('ai','rules')),
  model text,
  profile_hash text,
  generated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profile_analyses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_analyses TO authenticated;
DROP POLICY IF EXISTS "profile_analyses_own" ON public.profile_analyses;
CREATE POLICY "profile_analyses_own" ON public.profile_analyses FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ---------- job sources (where listings come from) ----------
CREATE TABLE IF NOT EXISTS public.job_sources (
  key text PRIMARY KEY,
  name text NOT NULL,
  website text,
  attribution text,
  enabled boolean NOT NULL DEFAULT true,
  last_sync_at timestamptz,
  last_sync_status text,
  last_sync_message text,
  last_sync_count integer
);
ALTER TABLE public.job_sources ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.job_sources TO anon, authenticated;
DROP POLICY IF EXISTS "job_sources_select_all" ON public.job_sources;
CREATE POLICY "job_sources_select_all" ON public.job_sources FOR SELECT TO anon, authenticated USING (true);
-- Writes happen only with the service-role key (edge function); no write policy for clients.

INSERT INTO public.job_sources (key, name, website, attribution) VALUES
  ('employer', 'Posted on KaushalSetu by an employer', NULL, NULL),
  ('admin', 'Added by KaushalSetu staff', NULL, NULL),
  ('adzuna', 'Adzuna', 'https://www.adzuna.in', 'Jobs by Adzuna')
ON CONFLICT (key) DO NOTHING;

-- ---------- jobs: allow listings from outside sources ----------
ALTER TABLE public.jobs ALTER COLUMN company_id DROP NOT NULL;
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'employer',
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS apply_url text,
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS location_text text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS education_required text,
  ADD COLUMN IF NOT EXISTS languages_required text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS posted_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS description_is_summary boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS salary_disclosed boolean NOT NULL DEFAULT false;

ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_source_fkey;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_source_fkey FOREIGN KEY (source) REFERENCES public.job_sources(key);
ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_outside_source_has_way_to_apply;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_outside_source_has_way_to_apply
  CHECK (source = 'employer' OR apply_url IS NOT NULL OR contact_phone IS NOT NULL OR contact_email IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_source_external ON public.jobs(source, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_category ON public.jobs(category);

-- Existing employer posts: the posting date is their creation date; salary is disclosed when set.
UPDATE public.jobs SET posted_at = created_at WHERE posted_at IS NULL;
UPDATE public.jobs SET salary_disclosed = true WHERE salary_disclosed = false AND (salary_min > 0 OR salary_max > 0);

DROP POLICY IF EXISTS "jobs_admin_write" ON public.jobs;
CREATE POLICY "jobs_admin_write" ON public.jobs FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---------- verified learning catalogue ----------
CREATE TABLE IF NOT EXISTS public.learning_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  provider text NOT NULL,
  url text NOT NULL,
  kind text NOT NULL DEFAULT 'course' CHECK (kind IN ('course','platform','training_centre')),
  cost_type text NOT NULL CHECK (cost_type IN ('free','freemium','paid','varies')),
  cost_note text,
  description text NOT NULL,
  skills text[] NOT NULL DEFAULT '{}',
  level text NOT NULL DEFAULT 'beginner' CHECK (level IN ('beginner','intermediate','advanced')),
  languages text[] NOT NULL DEFAULT '{English}',
  duration_text text,
  certificate boolean NOT NULL DEFAULT false,
  entry_level boolean NOT NULL DEFAULT true,
  url_verified boolean NOT NULL DEFAULT false,
  verified_on date NOT NULL,
  verification_note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.learning_resources TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.learning_resources TO authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS idx_learning_resources_url_title ON public.learning_resources(url, title);
DROP POLICY IF EXISTS "learning_resources_select_all" ON public.learning_resources;
CREATE POLICY "learning_resources_select_all" ON public.learning_resources FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "learning_resources_admin_write" ON public.learning_resources;
CREATE POLICY "learning_resources_admin_write" ON public.learning_resources FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.learning_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved','in_progress','completed')),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id)
);
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_progress TO authenticated;
DROP POLICY IF EXISTS "learning_progress_own" ON public.learning_progress;
CREATE POLICY "learning_progress_own" ON public.learning_progress FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.course_recommendations (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  score numeric NOT NULL,
  reasons text[] NOT NULL DEFAULT '{}',
  generated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id)
);
ALTER TABLE public.course_recommendations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_recommendations TO authenticated;
DROP POLICY IF EXISTS "course_recommendations_own" ON public.course_recommendations;
CREATE POLICY "course_recommendations_own" ON public.course_recommendations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Remove the placeholder local courses that were seeded in migration 002. They named
-- institutes that were never verified, so they are not real listings. Courses created
-- by real trainers (trainer_id set) are untouched.
DELETE FROM public.courses
WHERE trainer_id IS NULL
  AND institute IN (
    'Moodbidri Computer Training Centre', 'Moodbidri Technical Training Institute', 'Moodbidri Women Skill Centre',
    'Moodbidri Accounting Academy', 'Moodbidri Language Institute', 'Dakshina Kannada Green Energy Academy',
    'Moodbidri Beauty and Wellness Institute'
  );

-- ---------- skills catalogue ----------
INSERT INTO skills (name, category, demand_level) VALUES
  ('Tailoring and stitching', 'Textile & Tailoring', 'medium'),
  ('Embroidery and alterations', 'Textile & Tailoring', 'medium'),
  ('Cooking', 'Food & Hospitality', 'medium'),
  ('Baking', 'Food & Hospitality', 'medium'),
  ('Hospitality service', 'Food & Hospitality', 'medium'),
  ('Cleaning and housekeeping', 'Food & Hospitality', 'medium'),
  ('Shop assistance', 'Retail & Sales', 'medium'),
  ('Sales', 'Retail & Sales', 'medium'),
  ('Customer service', 'Retail & Sales', 'medium'),
  ('Cash handling and billing', 'Retail & Sales', 'medium'),
  ('Computer basics', 'Office & Computer', 'medium'),
  ('MS Office', 'Office & Computer', 'medium'),
  ('Typing', 'Office & Computer', 'medium'),
  ('Data entry', 'Office & Computer', 'medium'),
  ('Accounting', 'Office & Computer', 'medium'),
  ('Tally', 'Office & Computer', 'medium'),
  ('Reception and front office', 'Office & Computer', 'medium'),
  ('Plumbing', 'Technical Trades', 'medium'),
  ('Electrical work', 'Technical Trades', 'medium'),
  ('Welding', 'Technical Trades', 'medium'),
  ('Carpentry', 'Technical Trades', 'medium'),
  ('Mobile repair', 'Technical Trades', 'medium'),
  ('Factory and machine operation', 'Technical Trades', 'medium'),
  ('Driving', 'Transport & Security', 'medium'),
  ('Delivery and logistics', 'Transport & Security', 'medium'),
  ('Security services', 'Transport & Security', 'medium'),
  ('Farming', 'Agriculture', 'medium'),
  ('Gardening', 'Agriculture', 'medium'),
  ('Beauty and salon services', 'Personal Services', 'medium'),
  ('Teaching', 'Education & Creative', 'medium'),
  ('Graphic design', 'Education & Creative', 'medium'),
  ('Programming', 'Technology & Marketing', 'medium'),
  ('Digital marketing', 'Technology & Marketing', 'medium'),
  ('Communication', 'Soft Skills', 'medium'),
  ('Spoken English', 'Soft Skills', 'medium'),
  ('Management', 'Soft Skills', 'medium'),
  ('Teamwork', 'Soft Skills', 'medium')
ON CONFLICT (name) DO NOTHING;

-- ---------- storage: private buckets, one folder per user ----------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
  ('resumes', 'resumes', false, 5242880, ARRAY['application/pdf']),
  ('certificates', 'certificates', false, 5242880, ARRAY['application/pdf','image/jpeg','image/png'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "ks_files_select_own" ON storage.objects;
CREATE POLICY "ks_files_select_own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('resumes','certificates') AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "ks_files_insert_own" ON storage.objects;
CREATE POLICY "ks_files_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('resumes','certificates') AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "ks_files_update_own" ON storage.objects;
CREATE POLICY "ks_files_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('resumes','certificates') AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id IN ('resumes','certificates') AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "ks_files_delete_own" ON storage.objects;
CREATE POLICY "ks_files_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('resumes','certificates') AND (storage.foldername(name))[1] = auth.uid()::text);

-- An employer may read a resume only when the candidate attached it to an application to that employer's job.
DROP POLICY IF EXISTS "ks_resumes_employer_read" ON storage.objects;
CREATE POLICY "ks_resumes_employer_read" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'resumes' AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.companies c ON c.id = j.company_id
      WHERE a.resume_url = storage.objects.name AND c.owner_id = auth.uid()
    )
  );
