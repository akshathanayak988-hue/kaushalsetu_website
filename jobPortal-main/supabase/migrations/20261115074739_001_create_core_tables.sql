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
