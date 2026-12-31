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
