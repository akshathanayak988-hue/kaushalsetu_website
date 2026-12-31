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
