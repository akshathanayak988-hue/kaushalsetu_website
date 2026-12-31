import type { Job } from '@/lib/types';
import { enrichJob } from '@/lib/matching';
import { educationRank, findPlace, distanceKm, PLACES } from '../../supabase/functions/_shared/taxonomy';

export interface JobFilters {
  q: string;
  location: string;
  minSalary: number | null;
  category: string;
  education: string;
  experience: '' | 'fresher' | 'upto2' | 'above2';
  jobType: string;
  source: string;
}

/**
 * Highest disclosed salary as rupees per month (0 = not disclosed). Listings from outside feeds are stored monthly.
 * Employer-posted jobs may hold annual figures (the old form accepted LPA), so values from 100000 up are read as annual.
 */
export function monthlySalaryTop(job: Job): number {
  const top = Math.max(job.salary_max || 0, job.salary_min || 0);
  if (top <= 0) return 0;
  return job.source === 'employer' && top >= 100000 ? Math.round(top / 12) : top;
}

export function formatJobSalary(job: Job): string {
  const top = monthlySalaryTop(job);
  if (top <= 0) return 'Salary not disclosed';
  const k = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const annual = job.source === 'employer' && Math.max(job.salary_max || 0, job.salary_min || 0) >= 100000;
  const lo = job.salary_min ? (annual ? job.salary_min / 12 : job.salary_min) : 0;
  const hi = annual ? top : (job.salary_max || top);
  return `${lo && lo !== hi ? `${k(lo)} – ` : ''}${k(hi)} per month`;
}

export const DEFAULT_FILTERS: JobFilters = { q: '', location: '', minSalary: null, category: '', education: '', experience: '', jobType: '', source: '' };

export const hasActiveFilters = (f: JobFilters) => JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS);

const lc = (s: string | null | undefined) => (s ?? '').toLowerCase();

/** Every filter reads the same fields the job card displays. Rules are documented inline. */
export function jobPassesFilters(job: Job, f: JobFilters): boolean {
  const e = enrichJob(job);

  if (f.q.trim()) {
    const q = lc(f.q.trim());
    const hay = [job.title, job.company_name, job.company?.company_name].map(lc).join(' ');
    if (!hay.includes(q)) return false; // title / employer text search
  }

  if (f.location.trim()) {
    const want = f.location.trim();
    const jobText = [job.city, job.location_text, job.district].filter(Boolean).join(' ');
    const wantPlace = findPlace(want);
    const jobPlace = findPlace(jobText);
    const textHit = lc(jobText).includes(lc(want));
    const placeHit = !!wantPlace && !!jobPlace && wantPlace.name === jobPlace.name;
    if (!textHit && !placeHit) return false;
  }

  // Salary: needs a disclosed salary. Jobs with no salary are hidden while this filter is on.
  if (f.minSalary) {
    const top = monthlySalaryTop(job);
    if (top <= 0 || top < f.minSalary) return false;
  }

  if (f.category && e.category !== f.category) return false;

  // Education: jobs that need at most the chosen level (so "12th Pass" shows 10th and 12th jobs). Unstated requirement = open to all.
  if (f.education) {
    const need = educationRank(e.education);
    const have = educationRank(f.education);
    if (need !== null && have !== null && need > have) return false;
  }

  // Experience: unspecified experience is hidden while this filter is on.
  if (f.experience) {
    const x = e.experience;
    if (x === null || x === undefined) return false;
    if (f.experience === 'fresher' && x > 0) return false;
    if (f.experience === 'upto2' && x > 2) return false;
    if (f.experience === 'above2' && x <= 2) return false;
  }

  if (f.jobType && job.job_type !== f.jobType) return false;
  if (f.source && job.source !== f.source) return false;
  return true;
}

export type Freshness = { level: 'fresh' | 'stale'; label: string };

/** Honest freshness label: external listings are only "recent" if our last sync saw them in the last 7 days. */
export function freshness(job: Job, now = Date.now()): Freshness {
  const checked = job.last_verified_at ?? job.posted_at ?? job.created_at;
  const days = Math.floor((now - new Date(checked).getTime()) / 86400000);
  if (job.source === 'employer') {
    return days > 30
      ? { level: 'stale', label: `Posted ${days} days ago, check that it is still open` }
      : { level: 'fresh', label: `Posted by employer ${days <= 0 ? 'today' : `${days}d ago`}` };
  }
  return days > 7
    ? { level: 'stale', label: `Not recently verified (last seen at source ${days} days ago)` }
    : { level: 'fresh', label: `Seen at source ${days <= 0 ? 'today' : `${days}d ago`}` };
}

export const isExpired = (job: Job, now = Date.now()) => (job.deadline ? new Date(job.deadline).getTime() < now - 86400000 : false);

const norm = (s: string | null | undefined) => lc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const placeOf = (job: Job) => findPlace(job.city ?? '')?.name ?? findPlace(job.location_text ?? '')?.name ?? norm(job.city);
const SOURCE_PRIORITY: Record<string, number> = { employer: 0, admin: 1 };

/**
 * Removes the same vacancy listed by more than one source. Two listings count as the same only when the title, the employer
 * AND the town all match (so a Moodbidri job and a Mangaluru job are never merged). Listings with no employer name are never merged.
 * The copy we keep: employer-posted first, then staff-added, then one that has an apply link, then the newest.
 */
export function dedupeJobs(jobs: Job[]): Job[] {
  const better = (a: Job, b: Job) => {
    const pa = SOURCE_PRIORITY[a.source] ?? 2; const pb = SOURCE_PRIORITY[b.source] ?? 2;
    if (pa !== pb) return pa < pb;
    const la = !!(a.apply_url || a.source_url); const lb = !!(b.apply_url || b.source_url);
    if (la !== lb) return la;
    return new Date(a.posted_at ?? a.created_at).getTime() >= new Date(b.posted_at ?? b.created_at).getTime();
  };
  const keyOf = (j: Job) => { const c = norm(j.company_name || j.company?.company_name); return c ? `${norm(j.title)}|${c}|${placeOf(j)}` : null; };
  const winner = new Map<string, Job>();
  for (const j of jobs) { const k = keyOf(j); if (!k) continue; const w = winner.get(k); if (!w || (w !== j && better(j, w))) winner.set(k, j); }
  return jobs.filter((j) => { const k = keyOf(j); return k === null || winner.get(k) === j; });
}

const MOODBIDRI = PLACES.find((p) => p.name === 'Moodbidri')!;
/**
 * Sort rank by closeness to Moodbidri. 0 = Moodbidri itself (always first). Every other known town gets 1 + its distance in km from Moodbidri,
 * so nearby towns come next, then Mangaluru, then Udupi and further. A job whose town is not known goes last (1000).
 * The town comes from the job's own stored city or location text, never guessed.
 */
export const moodbidriRank = (job: Job) => {
  const place = findPlace(job.city ?? '') ?? findPlace(job.location_text ?? '');
  if (!place) return 1000;
  return place.name === 'Moodbidri' ? 0 : 1 + Math.round(distanceKm(MOODBIDRI, place));
};
