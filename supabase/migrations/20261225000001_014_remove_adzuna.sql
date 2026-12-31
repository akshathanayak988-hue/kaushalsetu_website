-- 014: Adzuna is gone. Remove its jobs and source row, make sure the Occupee source row exists.
DELETE FROM public.jobs WHERE source = 'adzuna';
DELETE FROM public.job_sources WHERE key = 'adzuna';
INSERT INTO public.job_sources (key, name, website, attribution, enabled)
VALUES ('occupee', 'Occupee', 'https://occupee.com', 'Jobs from Occupee (occupee.com)', true)
ON CONFLICT (key) DO NOTHING;
