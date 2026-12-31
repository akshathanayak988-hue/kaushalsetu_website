/*
# Create Core Tables for Skill Development & Employment Portal

## Overview
This migration creates the foundational schema for a local skill development and employment information portal.
It includes tables for user profiles, companies, jobs, applications, courses, enrollments, government schemes,
notifications, and skills. Row Level Security is enabled on every table with role-based policies.

## New Tables
1. profiles — extends auth.users with role (candidate/company/trainer/admin), location, and verification status
2. companies — company profiles linked to an owner user, with approval flow and integration settings
3. skills — master list of skills with category and demand level
4. jobs — job postings by companies with skills, salary, location, and status
5. applications — job applications by candidates with match score and status history
6. candidate_profiles — detailed candidate info (education, experience, resume, preferences)
7. courses — training courses with skills taught, trainer, mode, fees
8. enrollments — candidate enrollments in courses with progress tracking
9. schemes — government schemes with eligibility and benefits
10. notifications — user notifications with read status

## Security
- RLS enabled on all tables
- Profiles: users can read/update their own; public can read non-sensitive fields
- Companies: public read of approved; owner can CRUD their own; admin full access
- Jobs: public read of open jobs; company owner can CRUD their own jobs
- Applications: candidates see their own; companies see applications for their jobs
- Candidate profiles: only the owner can read/write; companies can search approved
- Courses: public read; trainers/admins can CRUD
- Enrollments: candidate sees own; trainer sees enrollments in their courses
- Schemes: public read; admin CRUD
- Notifications: user sees only their own
- Skills: public read; admin CRUD

## Notes
- All tables use uuid primary keys with gen_random_uuid()
- Timestamps via timestamptz DEFAULT now()
- Foreign keys with ON DELETE CASCADE where appropriate
- Indexes on frequently queried columns (city, district, status, skills)
*/

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  phone text,
  role text NOT NULL DEFAULT 'candidate' CHECK (role IN ('candidate','company','trainer','admin')),
  city text,
  district text,
  state text,
  pincode text,
  profile_photo text,
  is_verified boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT ON profiles TO anon;

DROP POLICY IF EXISTS "profiles_select_own_or_public" ON profiles;
CREATE POLICY "profiles_select_own_or_public"
ON profiles FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own"
ON profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own"
ON profiles FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON profiles;
CREATE POLICY "profiles_delete_own"
ON profiles FOR DELETE TO authenticated
USING (auth.uid() = id);

-- ============================================================
-- COMPANIES
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  industry text,
  size text,
  website text,
  logo_url text,
  description text,
  address text,
  city text,
  district text,
  state text,
  gst_number text,
  is_approved boolean NOT NULL DEFAULT false,
  api_key_hash text,
  webhook_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON companies TO authenticated;
GRANT SELECT ON companies TO anon;

CREATE INDEX IF NOT EXISTS idx_companies_city ON companies(city);
CREATE INDEX IF NOT EXISTS idx_companies_is_approved ON companies(is_approved);

DROP POLICY IF EXISTS "companies_select_public_approved" ON companies;
CREATE POLICY "companies_select_public_approved"
ON companies FOR SELECT TO anon, authenticated
USING (is_approved = true OR auth.uid() = owner_id);

DROP POLICY IF EXISTS "companies_insert_own" ON companies;
CREATE POLICY "companies_insert_own"
ON companies FOR INSERT TO authenticated
WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "companies_update_own" ON companies;
CREATE POLICY "companies_update_own"
ON companies FOR UPDATE TO authenticated
USING (auth.uid() = owner_id)
WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "companies_delete_own" ON companies;
CREATE POLICY "companies_delete_own"
ON companies FOR DELETE TO authenticated
USING (auth.uid() = owner_id);

-- ============================================================
-- SKILLS
-- ============================================================
CREATE TABLE IF NOT EXISTS skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  category text,
  demand_level text DEFAULT 'medium' CHECK (demand_level IN ('low','medium','high','very_high')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE skills ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON skills TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON skills TO authenticated;

DROP POLICY IF EXISTS "skills_select_all" ON skills;
CREATE POLICY "skills_select_all"
ON skills FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "skills_insert_authenticated" ON skills;
CREATE POLICY "skills_insert_authenticated"
ON skills FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "skills_update_authenticated" ON skills;
CREATE POLICY "skills_update_authenticated"
ON skills FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "skills_delete_authenticated" ON skills;
CREATE POLICY "skills_delete_authenticated"
ON skills FOR DELETE TO authenticated
USING (true);

-- ============================================================
-- JOBS
-- ============================================================
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  required_skills text[] DEFAULT '{}',
  job_type text NOT NULL DEFAULT 'full-time' CHECK (job_type IN ('full-time','part-time','internship','contract')),
  salary_min integer DEFAULT 0,
  salary_max integer DEFAULT 0,
  city text,
  district text,
  vacancies integer DEFAULT 1,
  experience_required integer DEFAULT 0,
  deadline date,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','draft')),
  views integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON jobs TO authenticated;
GRANT SELECT ON jobs TO anon;

CREATE INDEX IF NOT EXISTS idx_jobs_city ON jobs(city);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company_id);

DROP POLICY IF EXISTS "jobs_select_open" ON jobs;
CREATE POLICY "jobs_select_open"
ON jobs FOR SELECT TO anon, authenticated
USING (status = 'open' OR auth.uid() = (SELECT owner_id FROM companies WHERE companies.id = jobs.company_id));

DROP POLICY IF EXISTS "jobs_insert_company_owner" ON jobs;
CREATE POLICY "jobs_insert_company_owner"
ON jobs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = (SELECT owner_id FROM companies WHERE companies.id = company_id));

DROP POLICY IF EXISTS "jobs_update_owner" ON jobs;
CREATE POLICY "jobs_update_owner"
ON jobs FOR UPDATE TO authenticated
USING (auth.uid() = (SELECT owner_id FROM companies WHERE companies.id = jobs.company_id))
WITH CHECK (auth.uid() = (SELECT owner_id FROM companies WHERE companies.id = jobs.company_id));

DROP POLICY IF EXISTS "jobs_delete_owner" ON jobs;
CREATE POLICY "jobs_delete_owner"
ON jobs FOR DELETE TO authenticated
USING (auth.uid() = (SELECT owner_id FROM companies WHERE companies.id = jobs.company_id));

-- ============================================================
-- CANDIDATE PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS candidate_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  education text,
  skills text[] DEFAULT '{}',
  experience_years integer DEFAULT 0,
  resume_url text,
  preferred_job_type text,
  preferred_locations text[] DEFAULT '{}',
  languages text[] DEFAULT '{}',
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE candidate_profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON candidate_profiles TO authenticated;

CREATE INDEX IF NOT EXISTS idx_candidate_skills ON candidate_profiles USING GIN (skills);

DROP POLICY IF EXISTS "candidate_profiles_select_own" ON candidate_profiles;
CREATE POLICY "candidate_profiles_select_own"
ON candidate_profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "candidate_profiles_insert_own" ON candidate_profiles;
CREATE POLICY "candidate_profiles_insert_own"
ON candidate_profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "candidate_profiles_update_own" ON candidate_profiles;
CREATE POLICY "candidate_profiles_update_own"
ON candidate_profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "candidate_profiles_delete_own" ON candidate_profiles;
CREATE POLICY "candidate_profiles_delete_own"
ON candidate_profiles FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- ============================================================
-- APPLICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resume_url text,
  cover_note text,
  status text NOT NULL DEFAULT 'applied' CHECK (status IN ('applied','shortlisted','interview','hired','rejected')),
  match_score integer DEFAULT 0,
  applied_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON applications TO authenticated;

CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON applications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

DROP POLICY IF EXISTS "applications_select_candidate_or_company" ON applications;
CREATE POLICY "applications_select_candidate_or_company"
ON applications FOR SELECT TO authenticated
USING (
  auth.uid() = candidate_id
  OR auth.uid() = (SELECT c.owner_id FROM companies c JOIN jobs j ON j.company_id = c.id WHERE j.id = applications.job_id)
);

DROP POLICY IF EXISTS "applications_insert_candidate" ON applications;
CREATE POLICY "applications_insert_candidate"
ON applications FOR INSERT TO authenticated
WITH CHECK (auth.uid() = candidate_id);

DROP POLICY IF EXISTS "applications_update_candidate" ON applications;
CREATE POLICY "applications_update_candidate"
ON applications FOR UPDATE TO authenticated
USING (auth.uid() = candidate_id)
WITH CHECK (auth.uid() = candidate_id);

DROP POLICY IF EXISTS "applications_update_company" ON applications;
CREATE POLICY "applications_update_company"
ON applications FOR UPDATE TO authenticated
USING (auth.uid() = (SELECT c.owner_id FROM companies c JOIN jobs j ON j.company_id = c.id WHERE j.id = applications.job_id))
WITH CHECK (true);

DROP POLICY IF EXISTS "applications_delete_candidate" ON applications;
CREATE POLICY "applications_delete_candidate"
ON applications FOR DELETE TO authenticated
USING (auth.uid() = candidate_id);

-- ============================================================
-- COURSES
-- ============================================================
CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  category text,
  skills_taught text[] DEFAULT '{}',
  trainer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  institute text,
  mode text NOT NULL DEFAULT 'online' CHECK (mode IN ('online','offline','hybrid')),
  duration text,
  fee integer DEFAULT 0,
  city text,
  district text,
  start_date date,
  seats integer DEFAULT 0,
  is_government_scheme boolean NOT NULL DEFAULT false,
  certificate_provided boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE courses ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON courses TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON courses TO authenticated;

CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category);
CREATE INDEX IF NOT EXISTS idx_courses_city ON courses(city);

DROP POLICY IF EXISTS "courses_select_all" ON courses;
CREATE POLICY "courses_select_all"
ON courses FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "courses_insert_authenticated" ON courses;
CREATE POLICY "courses_insert_authenticated"
ON courses FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "courses_update_authenticated" ON courses;
CREATE POLICY "courses_update_authenticated"
ON courses FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "courses_delete_authenticated" ON courses;
CREATE POLICY "courses_delete_authenticated"
ON courses FOR DELETE TO authenticated
USING (true);

-- ============================================================
-- ENROLLMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled','completed','dropped')),
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  certificate_url text,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON enrollments TO authenticated;

CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_candidate ON enrollments(candidate_id);

DROP POLICY IF EXISTS "enrollments_select_owner_or_trainer" ON enrollments;
CREATE POLICY "enrollments_select_owner_or_trainer"
ON enrollments FOR SELECT TO authenticated
USING (
  auth.uid() = candidate_id
  OR auth.uid() = (SELECT trainer_id FROM courses WHERE courses.id = enrollments.course_id)
);

DROP POLICY IF EXISTS "enrollments_insert_candidate" ON enrollments;
CREATE POLICY "enrollments_insert_candidate"
ON enrollments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = candidate_id);

DROP POLICY IF EXISTS "enrollments_update_candidate_or_trainer" ON enrollments;
CREATE POLICY "enrollments_update_candidate_or_trainer"
ON enrollments FOR UPDATE TO authenticated
USING (
  auth.uid() = candidate_id
  OR auth.uid() = (SELECT trainer_id FROM courses WHERE courses.id = enrollments.course_id)
)
WITH CHECK (true);

DROP POLICY IF EXISTS "enrollments_delete_candidate" ON enrollments;
CREATE POLICY "enrollments_delete_candidate"
ON enrollments FOR DELETE TO authenticated
USING (auth.uid() = candidate_id);

-- ============================================================
-- SCHEMES (Government Schemes)
-- ============================================================
CREATE TABLE IF NOT EXISTS schemes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  eligibility text,
  benefits text,
  documents_required text[] DEFAULT '{}',
  apply_link text,
  state text,
  category text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE schemes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON schemes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON schemes TO authenticated;

DROP POLICY IF EXISTS "schemes_select_all" ON schemes;
CREATE POLICY "schemes_select_all"
ON schemes FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "schemes_insert_authenticated" ON schemes;
CREATE POLICY "schemes_insert_authenticated"
ON schemes FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "schemes_update_authenticated" ON schemes;
CREATE POLICY "schemes_update_authenticated"
ON schemes FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "schemes_delete_authenticated" ON schemes;
CREATE POLICY "schemes_delete_authenticated"
ON schemes FOR DELETE TO authenticated
USING (true);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO authenticated;

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read);

DROP POLICY IF EXISTS "notifications_select_own" ON notifications;
CREATE POLICY "notifications_select_own"
ON notifications FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_insert_own" ON notifications;
CREATE POLICY "notifications_insert_own"
ON notifications FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON notifications;
CREATE POLICY "notifications_update_own"
ON notifications FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON notifications;
CREATE POLICY "notifications_delete_own"
ON notifications FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- ============================================================
-- SAVED JOBS (junction table)
-- ============================================================
CREATE TABLE IF NOT EXISTS saved_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, job_id)
);

ALTER TABLE saved_jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON saved_jobs TO authenticated;

DROP POLICY IF EXISTS "saved_jobs_select_own" ON saved_jobs;
CREATE POLICY "saved_jobs_select_own"
ON saved_jobs FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "saved_jobs_insert_own" ON saved_jobs;
CREATE POLICY "saved_jobs_insert_own"
ON saved_jobs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "saved_jobs_delete_own" ON saved_jobs;
CREATE POLICY "saved_jobs_delete_own"
ON saved_jobs FOR DELETE TO authenticated
USING (auth.uid() = user_id);
/*
# Create user profile trigger and seed public data

## Overview
1. Creates a trigger function that automatically inserts a row into `profiles` when a new user signs up via Supabase Auth.
2. Seeds the `skills` table with 15 skills relevant to the Indian job market.
3. Seeds the `schemes` table with 5 government schemes.
4. Seeds the `courses` table with 8 sample courses.

## Security
- The trigger function runs as SECURITY DEFINER so it can insert into profiles even though the calling user is anon/authenticated.
- EXECUTE is revoked from PUBLIC/anon and granted to authenticated only.

## Notes
- The trigger fires AFTER INSERT on auth.users
- Seed data uses Indian city/district names and relevant skills
*/

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'phone'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

-- ============================================================
-- SEED SKILLS
-- ============================================================
INSERT INTO skills (name, category, demand_level) VALUES
  ('Tailoring', 'Textile', 'high'),
  ('Electrician', 'Technical', 'very_high'),
  ('Plumbing', 'Technical', 'high'),
  ('Carpentry', 'Technical', 'medium'),
  ('Welding', 'Technical', 'high'),
  ('Computer Basics', 'IT', 'very_high'),
  ('Data Entry', 'IT', 'high'),
  ('Tally Accounting', 'Finance', 'high'),
  ('Beauty & Wellness', 'Service', 'high'),
  ('Mobile Repair', 'Technical', 'medium'),
  ('Driving (LMV)', 'Transport', 'high'),
  ('Cooking & Bakery', 'Hospitality', 'medium'),
  ('Spoken English', 'Language', 'very_high'),
  ('Solar Panel Installation', 'Green Energy', 'high'),
  ('Organic Farming', 'Agriculture', 'medium')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- SEED SCHEMES
-- ============================================================
INSERT INTO schemes (name, description, eligibility, benefits, documents_required, apply_link, state, category) VALUES
  ('PMKVY - Skill India', 'Pradhan Mantri Kaushal Vikas Yojana provides free short-term skill training to youth.', 'Indian nationals aged 15-45 with Aadhaar', 'Free training, certification, and stipend up to Rs 8,000', ARRAY['Aadhaar Card','Bank Passbook','Passport Photo','10th Certificate'], 'https://www.pmkvyofficial.org', 'All States', 'Skill Training'),
  ('Mudra Yojana', 'Pradhan Mantri Mudra Yojana provides loans up to Rs 10 lakh for small businesses.', 'Any Indian citizen with a business plan for non-farm income activity', 'Loans up to Rs 10 lakh at low interest rates', ARRAY['Aadhaar Card','PAN Card','Business Plan','Bank Statement'], 'https://www.mudra.org.in', 'All States', 'Entrepreneurship'),
  ('DDU-GKY', 'Deen Dayal Upadhyaya Grameen Kaushalya Yojana for rural youth skill training and placement.', 'Rural youth aged 15-35 from BPL families', 'Free residential training, placement support, and post-placement support', ARRAY['Aadhaar Card','BPL Card','Village Certificate','Photo'], 'https://www.ddugky.gov.in', 'All States', 'Rural Development'),
  ('NULM - Urban Livelihoods', 'National Urban Livelihoods Mission for skill training of urban poor.', 'Urban poor aged 18-35', 'Free training and placement assistance with stipend', ARRAY['Aadhaar Card','Urban BPL Certificate','Photo'], 'https://nulm.gov.in', 'All States', 'Urban Livelihoods'),
  ('Startup India Seed Fund', 'Financial assistance up to Rs 50 lakh for proof of concept, prototype development, and product trials.', 'Startups recognized by DPIIT, less than 2 years old', 'Seed fund up to Rs 50 lakh', ARRAY['DPIIT Recognition Certificate','PAN Card','Pitch Deck','Bank Statement'], 'https://seedfund.startupindia.gov.in', 'All States', 'Entrepreneurship')
ON CONFLICT DO NOTHING;

-- ============================================================
-- SEED COURSES (no trainer assigned — public courses)
-- ============================================================
INSERT INTO courses (title, description, category, skills_taught, institute, mode, duration, fee, city, district, start_date, seats, is_government_scheme, certificate_provided) VALUES
  ('Basic Computer Course', 'Learn fundamentals of computers including MS Office, internet browsing, and email.', 'IT', ARRAY['Computer Basics','Data Entry'], 'Moodbidri Computer Training Centre', 'offline', '3 months', 2500, 'Moodbidri', 'Dakshina Kannada', '2027-02-01', 30, true, true),
  ('Electrician Training Program', 'Comprehensive electrical wiring, repair, and maintenance training with hands-on practice.', 'Technical', ARRAY['Electrician'], 'Moodbidri Technical Training Institute', 'offline', '6 months', 5000, 'Moodbidri', 'Dakshina Kannada', '2027-02-15', 25, true, true),
  ('Tailoring & Fashion Design', 'Learn stitching, pattern making, and basic fashion design for employment or self-employment.', 'Textile', ARRAY['Tailoring'], 'Moodbidri Women Skill Centre', 'offline', '4 months', 1500, 'Moodbidri', 'Dakshina Kannada', '2027-02-10', 40, true, true),
  ('Tally Prime with GST', 'Master Tally Prime accounting software with GST filing and return preparation.', 'Finance', ARRAY['Tally Accounting','Computer Basics'], 'Moodbidri Accounting Academy', 'online', '2 months', 3500, 'Moodbidri', 'Dakshina Kannada', '2027-02-05', 50, false, true),
  ('Spoken English & Communication', 'Improve your English speaking, pronunciation, and interview skills.', 'Language', ARRAY['Spoken English'], 'Moodbidri Language Institute', 'online', '3 months', 2000, 'Moodbidri', 'Dakshina Kannada', '2027-02-20', 60, false, true),
  ('Welding Technology Course', 'ARC, MIG, and TIG welding techniques with safety training and certification.', 'Technical', ARRAY['Welding'], 'Moodbidri Technical Training Institute', 'offline', '5 months', 4500, 'Moodbidri', 'Dakshina Kannada', '2027-03-06', 20, true, true),
  ('Solar Panel Installation', 'Learn installation, maintenance, and troubleshooting of solar panels.', 'Green Energy', ARRAY['Solar Panel Installation','Electrician'], 'Dakshina Kannada Green Energy Academy', 'offline', '2 months', 3000, 'Moodbidri', 'Dakshina Kannada', '2027-02-15', 25, true, true),
  ('Beauty & Wellness Course', 'Comprehensive beauty therapy, hair styling, and wellness training.', 'Service', ARRAY['Beauty & Wellness'], 'Moodbidri Beauty and Wellness Institute', 'offline', '4 months', 4000, 'Moodbidri', 'Dakshina Kannada', '2027-02-12', 30, true, true)
ON CONFLICT DO NOTHING;
-- Save chosen role on signup (never allow admin from client metadata)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r text := COALESCE(NEW.raw_user_meta_data->>'role','candidate');
BEGIN
  IF r NOT IN ('candidate','company','trainer') THEN r := 'candidate'; END IF;
  INSERT INTO public.profiles (id, name, email, phone, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
          NEW.email, NEW.raw_user_meta_data->>'phone', r);
  RETURN NEW;
END $$;

-- Block users from changing their own role / verification
CREATE OR REPLACE FUNCTION public.protect_profile_role() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.role IS DISTINCT FROM OLD.role
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role='admin') THEN
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_role ON profiles;
CREATE TRIGGER trg_protect_profile_role BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- Restrict skills/courses writes to admin (courses also trainer)
DROP POLICY IF EXISTS "skills_insert_authenticated" ON skills;
DROP POLICY IF EXISTS "skills_update_authenticated" ON skills;
DROP POLICY IF EXISTS "skills_delete_authenticated" ON skills;
CREATE POLICY "skills_admin_write" ON skills FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role='admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role='admin'));

DROP POLICY IF EXISTS "courses_insert_authenticated" ON courses;
DROP POLICY IF EXISTS "courses_update_authenticated" ON courses;
DROP POLICY IF EXISTS "courses_delete_authenticated" ON courses;
CREATE POLICY "courses_staff_write" ON courses FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role IN ('trainer','admin')))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role IN ('trainer','admin')));

-- Server-side admin access (the UI route guard alone is not security)
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$;

DROP POLICY IF EXISTS "profiles_admin_update" ON profiles;
CREATE POLICY "profiles_admin_update" ON profiles FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "companies_admin_all" ON companies;
CREATE POLICY "companies_admin_all" ON companies FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "jobs_admin_select" ON jobs;
CREATE POLICY "jobs_admin_select" ON jobs FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "applications_admin_select" ON applications;
CREATE POLICY "applications_admin_select" ON applications FOR SELECT TO authenticated USING (public.is_admin());

-- After you register, make yourself admin (change the email):
-- UPDATE profiles SET role='admin' WHERE email='your@email.com';

-- ============================================================
-- 004: first-time onboarding
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb;
UPDATE public.profiles SET onboarding_completed = true WHERE created_at < now();

-- ============================================================
-- 005: schemes writable by admin only
-- ============================================================
DROP POLICY IF EXISTS "schemes_insert_authenticated" ON schemes;
DROP POLICY IF EXISTS "schemes_update_authenticated" ON schemes;
DROP POLICY IF EXISTS "schemes_delete_authenticated" ON schemes;
CREATE POLICY "schemes_admin_write" ON schemes FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ===== 006_profile_jobs_learning =====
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
  ('occupee', 'Occupee', 'https://occupee.com', 'Jobs from Occupee (occupee.com)')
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

-- ===== 007_seed_learning_resources =====
-- ============================================================
-- 007: Seed the verified learning catalogue.
-- Every row was checked against live search results on 2026-12-20 (see verification_note).
-- Only resources whose pages could be confirmed are listed. Admins can add more.
-- ============================================================
INSERT INTO public.learning_resources
  (title, provider, url, kind, cost_type, cost_note, description, skills, level, languages, duration_text, certificate, entry_level, url_verified, verified_on, verification_note)
VALUES
  ('Skill India Digital Hub: free courses and certificates', 'Skill India Digital Hub (Ministry of Skill Development and Entrepreneurship)', 'https://www.skillindiadigital.gov.in/', 'platform', 'free', 'Government platform; courses are listed as free to learners.', 'Government of India learning platform with free online courses, digital certificates and links to jobs and apprenticeships.', ARRAY['Computer basics','Communication','Digital marketing','Programming','Accounting','Customer service']::text[], 'beginner', ARRAY['English','Hindi']::text[], NULL, true, true, true, DATE '2026-12-20', 'Official portal URL appeared in PIB, india.gov.in and Vikaspedia results (search, 20 Dec 2026). Course list changes; browse by sector.'),
  ('Find a Skill India / PMKVY training centre (in-person)', 'Skill India Digital Hub (Ministry of Skill Development and Entrepreneurship)', 'https://www.skillindiadigital.gov.in/', 'training_centre', 'varies', 'Fees depend on the scheme and centre. Many government-supported short-term courses are free or subsidised; ask the centre.', 'Search government-recognised training centres by state, district and sector for hands-on training such as electrical, tailoring, beauty, retail and more. Availability near Moodbidri depends on current batches, so check before travelling.', ARRAY['Tailoring and stitching','Plumbing','Electrical work','Welding','Carpentry','Mobile repair','Beauty and salon services','Cooking','Cleaning and housekeeping','Shop assistance','Security services','Farming','Gardening','Driving']::text[], 'beginner', ARRAY['English','Hindi','Kannada']::text[], NULL, true, true, true, DATE '2026-12-20', 'Centre search by state/district/sector described on the official portal (search results, 20 Dec 2026). Whether a centre near Moodbidri offers a given trade was NOT checked.'),
  ('SWAYAM: free university-level online courses', 'SWAYAM (Ministry of Education, with NPTEL IIT Madras)', 'https://swayam.gov.in/', 'platform', 'freemium', 'Learning is free. An optional certificate requires a paid, in-person proctored exam.', 'National MOOC platform with courses from school level to postgraduate across many subjects. Browse by discipline for teaching, commerce, management and more.', ARRAY['Teaching','Accounting','Management','Communication','Computer basics']::text[], 'intermediate', ARRAY['English','Hindi']::text[], NULL, true, false, true, DATE '2026-12-20', 'swayam.gov.in/about and /nc_details/NPTEL returned in search (20 Dec 2026); free-to-learn and paid proctored exam confirmed on the About page.'),
  ('NPTEL: IIT and IISc online courses', 'NPTEL (IITs and IISc)', 'https://nptel.ac.in/', 'platform', 'freemium', 'Free to enrol and learn. Optional proctored certification exam has a fee (listed as Rs 1000 on NPTEL pages; check the current amount).', 'Engineering, science and humanities courses from the IITs. Useful if you are studying a diploma or degree or want technical depth.', ARRAY['Programming','Electrical work','Computer basics','Management']::text[], 'intermediate', ARRAY['English']::text[], 'Typically 8 to 12 weeks per course', true, false, true, DATE '2026-12-20', 'nptel.ac.in/aboutus and /semester appeared in search results (20 Dec 2026); free enrolment and exam fee statements read from NPTEL/SWAYAM pages.'),
  ('Computer Basics (free tutorial)', 'GCFGlobal / LearnFree', 'https://edu.gcfglobal.org/en/computerbasics/', 'course', 'free', NULL, 'Beginner tutorial covering hardware, software, using a computer, using the internet, and safety and maintenance. No experience needed.', ARRAY['Computer basics']::text[], 'beginner', ARRAY['English']::text[], NULL, false, true, true, DATE '2026-12-20', 'Page and section list (Hardware Basics, Software Basics, Using the Internet, Safety) seen in search results, 20 Dec 2026.'),
  ('Excel (free tutorial)', 'GCFGlobal / LearnFree', 'https://edu.gcfglobal.org/en/excel/', 'course', 'free', NULL, 'Step-by-step Excel lessons: formulas, functions, formatting, charts and tables. Helpful for office assistant, data entry and accounts roles.', ARRAY['MS Office','Data entry','Accounting']::text[], 'beginner', ARRAY['English']::text[], 'About 5 hours 27 minutes (Excel Foundations course)', false, true, true, DATE '2026-12-20', 'URL appeared in search results; the 5 h 27 min figure is from a Michigan State University resource page describing LearnFree Excel Foundations (20 Dec 2026).'),
  ('Typing Tutorial (free)', 'GCFGlobal / LearnFree', 'https://edu.gcfglobal.org/en/typing/', 'course', 'free', NULL, 'Touch-typing lessons with finger positions and practice. Good first step for data entry and office jobs.', ARRAY['Typing','Data entry']::text[], 'beginner', ARRAY['English']::text[], NULL, false, true, false, DATE '2026-12-20', 'Existence confirmed: a University of Maryland resource page describes GCF Global Typing Tutorial (20 Dec 2026). This exact URL did not appear in search results and was not opened.'),
  ('LearnEnglish: free English practice', 'British Council', 'https://learnenglish.britishcouncil.org/', 'platform', 'free', 'All learning materials are free; an account is optional.', 'Listening, reading, speaking, grammar and vocabulary practice for adult learners, plus business English. Helps with interviews and customer-facing jobs.', ARRAY['Spoken English','Communication','Customer service']::text[], 'beginner', ARRAY['English']::text[], NULL, false, true, true, DATE '2026-12-20', 'Site and FAQ ("all learning materials are free") returned in search results, 20 Dec 2026.'),
  ('CS50x: Introduction to Computer Science', 'Harvard University (CS50)', 'https://cs50.harvard.edu/x/', 'course', 'free', 'Free to take; a free certificate is available. A verified certificate costs extra.', 'Harvard''s introductory computer science and programming course (C, Python, SQL, web). Demanding but suitable for beginners who are comfortable in English.', ARRAY['Programming']::text[], 'intermediate', ARRAY['English']::text[], 'About 11 to 12 weeks, self-paced', true, false, true, DATE '2026-12-20', 'cs50.harvard.edu/x/syllabus and /courses returned in search; duration from Harvard Online (11 weeks) and Harvard PLL (12 weeks), 20 Dec 2026.'),
  ('freeCodeCamp: learn to code', 'freeCodeCamp', 'https://www.freecodecamp.org/', 'platform', 'free', 'Non-profit; free certifications.', 'Interactive coding lessons and projects in your browser: web design, JavaScript, Python and more, with free certifications.', ARRAY['Programming','Graphic design']::text[], 'beginner', ARRAY['English']::text[], NULL, true, false, true, DATE '2026-12-20', 'freecodecamp.org home page returned in search results listing free certifications (20 Dec 2026).'),
  ('Bharat Skills: ITI trade study material', 'Directorate General of Training (DGT), Government of India', 'https://bharatskills.gov.in/', 'platform', 'free', 'Core learning resources are free.', 'Official ITI learning portal with e-books, videos, question banks and mock tests for trades such as Electrician, Wireman, Welder, Fitter and COPA (computer operator).', ARRAY['Electrical work','Welding','Computer basics','Factory and machine operation']::text[], 'beginner', ARRAY['English','Hindi']::text[], NULL, false, true, true, DATE '2026-12-20', 'bharatskills.gov.in and /Home/CTS (trade list: Electrician, Fitter, Electronics Mechanic, COPA, Mechanic Motor Vehicle, Welder, Wireman) returned in search, 20 Dec 2026.'),
  ('Digital Marketing Certification Course', 'HubSpot Academy', 'https://academy.hubspot.com/courses/digital-marketing', 'course', 'free', 'Free certification course; an account is needed.', 'Covers SEO, social media, email marketing, lead generation and reporting. A free way to learn digital marketing basics for small businesses.', ARRAY['Digital marketing','Sales','Communication']::text[], 'beginner', ARRAY['English']::text[], NULL, true, true, true, DATE '2026-12-20', 'Course page returned in search results marked FREE Certification Course (20 Dec 2026).'),
  ('Graphic Design Essentials', 'Canva Design School', 'https://www.canva.com/design-school/courses/graphic-design-essentials', 'course', 'free', 'Canva Design School courses are free.', 'Short beginner course on design elements, principles, typography, colour theory and mood boards, with a shareable certificate.', ARRAY['Graphic design']::text[], 'beginner', ARRAY['English']::text[], '53 minutes, 10 lessons', true, true, true, DATE '2026-12-20', 'Course page returned in search results showing 53m, 10 lessons, Beginner, shareable certificate (20 Dec 2026).'),
  ('Google Digital Marketing and E-commerce Professional Certificate', 'Google on Coursera', 'https://www.coursera.org/professional-certificates/google-digital-marketing-ecommerce', 'course', 'paid', 'Included with a Coursera Plus subscription; price changes often and financial aid may be offered. Check Coursera for today''s price.', 'Eight-course beginner programme on digital marketing channels, analytics and building an online store, with a shareable certificate.', ARRAY['Digital marketing','Sales','Customer service']::text[], 'beginner', ARRAY['English']::text[], 'About 6 months at 10 hours a week (per Coursera)', true, true, true, DATE '2026-12-20', 'Coursera page returned in search results with 8-course series and 6 months at 10 hours a week (20 Dec 2026).'),
  ('Improving Communication Skills', 'University of Pennsylvania (Wharton) on Coursera', 'https://www.coursera.org/learn/wharton-communication-skills', 'course', 'paid', 'Included with Coursera Plus; Coursera may offer a free preview or financial aid. Check the course page.', 'Four-module course on persuasion, active listening, building trust and choosing the right way to communicate. Taught in English.', ARRAY['Communication','Management','Teamwork']::text[], 'intermediate', ARRAY['English']::text[], NULL, true, false, true, DATE '2026-12-20', 'Coursera course page returned in search results (4 modules, Included with Coursera Plus), 20 Dec 2026.'),
  ('The Complete Python Bootcamp: From Zero to Hero in Python', 'Udemy', 'https://www.udemy.com/course/complete-python-bootcamp-from-zero-to-hero-in-python/', 'course', 'paid', 'One-time purchase; Udemy prices vary with discounts. Check Udemy for today''s price.', 'Beginner-friendly video course on Python programming with coding exercises.', ARRAY['Programming']::text[], 'beginner', ARRAY['English']::text[], NULL, true, false, true, DATE '2026-12-20', 'Udemy course page returned in search results with its curriculum text (20 Dec 2026).')
ON CONFLICT (url, title) DO UPDATE SET
  provider = EXCLUDED.provider, kind = EXCLUDED.kind, cost_type = EXCLUDED.cost_type, cost_note = EXCLUDED.cost_note,
  description = EXCLUDED.description, skills = EXCLUDED.skills, level = EXCLUDED.level, languages = EXCLUDED.languages,
  duration_text = EXCLUDED.duration_text, certificate = EXCLUDED.certificate, entry_level = EXCLUDED.entry_level,
  url_verified = EXCLUDED.url_verified, verified_on = EXCLUDED.verified_on, verification_note = EXCLUDED.verification_note;

-- ===== 008_lock_down_profiles =====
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

-- ===== 009_protect_workflow_columns =====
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

-- ===== 010_hardening =====
-- Hardening: link safety, indexes for common queries, and a small error log.

-- 1. Only http(s) links can be stored (blocks javascript: / data: URLs, an XSS vector).
ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_urls_are_http;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_urls_are_http CHECK (
  (apply_url IS NULL OR apply_url ~* '^https?://') AND (source_url IS NULL OR source_url ~* '^https?://')) NOT VALID;
ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_urls_are_http;
ALTER TABLE public.companies ADD CONSTRAINT companies_urls_are_http CHECK (
  (website IS NULL OR website ~* '^https?://') AND (logo_url IS NULL OR logo_url ~* '^https?://')) NOT VALID;
ALTER TABLE public.schemes DROP CONSTRAINT IF EXISTS schemes_url_is_http;
ALTER TABLE public.schemes ADD CONSTRAINT schemes_url_is_http CHECK (apply_link IS NULL OR apply_link ~* '^https?://') NOT VALID;

-- 2. Indexes for the queries the app runs most.
CREATE INDEX IF NOT EXISTS idx_jobs_open_recent ON public.jobs (created_at DESC) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_jobs_source ON public.jobs (source);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_user ON public.saved_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_course_recs_user ON public.course_recommendations (user_id);
CREATE INDEX IF NOT EXISTS idx_learning_progress_user ON public.learning_progress (user_id);

-- 3. Error log written by the app (no personal data). Anyone may add a row; only admins can read.
CREATE TABLE IF NOT EXISTS public.client_errors (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message text NOT NULL CHECK (char_length(message) <= 500),
  stack text CHECK (char_length(stack) <= 2000),
  url text CHECK (char_length(url) <= 200),
  user_agent text CHECK (char_length(user_agent) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.client_errors TO anon, authenticated;
GRANT SELECT, DELETE ON public.client_errors TO authenticated;
DROP POLICY IF EXISTS "client_errors_insert" ON public.client_errors;
DROP POLICY IF EXISTS "client_errors_admin_read" ON public.client_errors;
DROP POLICY IF EXISTS "client_errors_admin_delete" ON public.client_errors;
CREATE POLICY "client_errors_insert" ON public.client_errors FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "client_errors_admin_read" ON public.client_errors FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "client_errors_admin_delete" ON public.client_errors FOR DELETE TO authenticated USING (public.is_admin());
CREATE INDEX IF NOT EXISTS idx_client_errors_created ON public.client_errors (created_at DESC);

-- ===== 011_contact_messages =====
-- The About-page contact form used to show "thank you" and throw the message away. Store it for real.
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 200 AND email ~ '^[^@\s]+@[^@\s]+$'),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  handled boolean NOT NULL DEFAULT false
);
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_messages TO authenticated;
DROP POLICY IF EXISTS "contact_insert" ON public.contact_messages;
DROP POLICY IF EXISTS "contact_admin_all" ON public.contact_messages;
CREATE POLICY "contact_insert" ON public.contact_messages FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "contact_admin_all" ON public.contact_messages FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ===== 012_job_submissions =====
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

-- ===== 013_hardening_2 =====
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

-- ===== 014_remove_adzuna =====
-- 014: Adzuna is gone. Remove its jobs and source row, make sure the Occupee source row exists.
DELETE FROM public.jobs WHERE source = 'adzuna';
DELETE FROM public.job_sources WHERE key = 'adzuna';
INSERT INTO public.job_sources (key, name, website, attribution, enabled)
VALUES ('occupee', 'Occupee', 'https://occupee.com', 'Jobs from Occupee (occupee.com)', true)
ON CONFLICT (key) DO NOTHING;

-- ===== 015_performance =====
-- 015: performance cleanup (no change to who can see or change what)
-- 1. Row-level-security rules call auth.uid() once per query instead of once per row: auth.uid() becomes (select auth.uid()).
DO $$
DECLARE p record; u text; c text; stmt text; n int := 0;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check FROM pg_policies
    WHERE schemaname = 'public' AND (qual ~ 'auth\.uid\(\)' OR with_check ~ 'auth\.uid\(\)')
  LOOP
    u := regexp_replace(p.qual,       '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    c := regexp_replace(p.with_check, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    IF u IS NOT DISTINCT FROM p.qual AND c IS NOT DISTINCT FROM p.with_check THEN CONTINUE; END IF;
    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename)
         || CASE WHEN u IS NOT NULL THEN format(' USING (%s)', u) ELSE '' END
         || CASE WHEN c IS NOT NULL THEN format(' WITH CHECK (%s)', c) ELSE '' END;
    EXECUTE stmt; n := n + 1;
  END LOOP;
  RAISE NOTICE 'rewrote % policies', n;
END $$;

-- 2. Indexes on foreign keys that had none.
CREATE INDEX IF NOT EXISTS idx_companies_owner_id               ON public.companies (owner_id);
CREATE INDEX IF NOT EXISTS idx_course_recommendations_resource  ON public.course_recommendations (resource_id);
CREATE INDEX IF NOT EXISTS idx_courses_trainer_id               ON public.courses (trainer_id);
CREATE INDEX IF NOT EXISTS idx_learning_progress_resource       ON public.learning_progress (resource_id);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_job_id                ON public.saved_jobs (job_id);

-- ===== 016_contact_email =====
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

-- ===== 017_contact_close_direct_insert =====
-- Run only AFTER the new website is live: it stops anyone bypassing the Edge Function's checks.
DROP POLICY IF EXISTS "contact_insert" ON public.contact_messages;
REVOKE INSERT ON public.contact_messages FROM anon, authenticated;

-- ===== 018_security_audit_fixes =====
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

-- ===== 019_block_deactivated =====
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

-- ===== 020_audit_mfa_sessions =====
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
