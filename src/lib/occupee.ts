/**
 * Occupee jobs, read through our existing `occupee-jobs` Edge Function (which calls https://occupee.com/api/public/v1/jobs).
 * This is the live view; the sync-occupee function keeps a stored copy in our jobs table too. The function returns { success, jobs[], errors[] }; each job looks like
 *   { id: 'slug', title, company, location: 'Mangalore', state, work_mode, job_type, category,
 *     salary: { min, max, currency, period: 'monthly', label } | null, experience: { min_years, max_years, fresher_friendly } | null,
 *     summary, description, responsibilities[], qualifications[], skills[], posted_date: 'YYYY-MM-DD', valid_through: 'YYYY-MM-DD',
 *     source: 'Occupee', source_url, apply_url }
 * We turn each one into our normal Job so it goes through the same filters, matching and cards as every other source.
 */
import { supabase } from '@/lib/supabase';
import { cached } from '@/lib/cache';
import { occupeeRow, OCCUPEE_SOURCE, normalizeJobType, occupeeSalary } from '../../supabase/functions/_shared/occupee_map';
import type { Job } from '@/lib/types';

export { OCCUPEE_SOURCE, normalizeJobType, occupeeSalary };
export const OCCUPEE_ID_PREFIX = 'occupee:';
const FEED_TIMEOUT_MS = 20_000; // the function asks Occupee once per town, one after the other

/** Occupee jobs are not rows in our database, so they have no database id. Anything that needs a database id must skip them. */
export const isFeedJobId = (id: string | undefined | null) => !!id && id.startsWith(OCCUPEE_ID_PREFIX);

/** Row -> the Job the website uses. The id is not a database id (see isFeedJobId). */
export function occupeeToJob(raw: Record<string, unknown>, fetchedAt: string = new Date().toISOString()): Job | null {
  const row = occupeeRow(raw, fetchedAt);
  if (!row) return null;
  return { ...row, id: `${OCCUPEE_ID_PREFIX}${row.external_id}`, views: 0, created_at: row.posted_at ?? fetchedAt, updated_at: fetchedAt };
}

export interface FeedResult { jobs: Job[]; note: string | null }

async function fetchFeed(): Promise<FeedResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Occupee took too long to answer.')), FEED_TIMEOUT_MS); });
  try {
    // The function only accepts GET (invoke defaults to POST, which it would refuse).
    const { data, error } = await Promise.race([supabase.functions.invoke('occupee-jobs', { method: 'GET' }), limit]);
    if (error) throw new Error('Occupee jobs could not be loaded right now.');
    const body = (data ?? {}) as { success?: boolean; jobs?: unknown; errors?: unknown };
    if (body.success === false || !Array.isArray(body.jobs)) throw new Error('Occupee jobs could not be loaded right now.');
    const at = new Date().toISOString();
    const seen = new Set<string>();
    const jobs: Job[] = [];
    for (const r of body.jobs as Record<string, unknown>[]) {
      const j = r && typeof r === 'object' ? occupeeToJob(r, at) : null;
      if (j && !seen.has(j.id)) { seen.add(j.id); jobs.push(j); }
    }
    const errs = Array.isArray(body.errors) ? body.errors.length : 0;
    return { jobs, note: errs > 0 ? 'Some Occupee towns could not be checked right now, so a few listings may be missing.' : null };
  } finally { clearTimeout(timer); }
}

/** Cached for a minute (same 'jobs:' prefix as the page's other data, so "Try again" refreshes it). A failure is never cached. */
export const loadOccupeeJobs = () => cached('jobs:occupee', 60_000, fetchFeed);

export async function getOccupeeJob(id: string): Promise<Job | null> {
  try { return (await loadOccupeeJobs()).jobs.find((j) => j.id === id) ?? null; } catch { return null; }
}

/** Stored jobs plus live Occupee jobs, with a live job hidden when its stored copy exists (so it is shown once, from the database). */
export function mergeStoredAndLive(stored: Job[], live: Job[]): Job[] {
  const have = new Set(stored.filter((j) => j.source === OCCUPEE_SOURCE).map((j) => j.external_id));
  return [...stored, ...live.filter((f) => !have.has(f.external_id))];
}
