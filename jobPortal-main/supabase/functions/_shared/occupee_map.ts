/**
 * Turns one job from our `occupee-jobs` Edge Function (which wraps https://occupee.com/api/public/v1/jobs) into a row of our `jobs` table.
 * Used by BOTH the website (live view) and the `sync-occupee` function (stored copy), so the two can never disagree.
 * No imports except the shared town list, so Vite and Deno can both load it.
 *
 * Input shape (checked against the live API response):
 *   { id: 'slug', title, company, location: 'Mangalore', state, job_type, category,
 *     salary: { min, max, currency, period: 'monthly', label } | null, experience: { min_years, max_years, fresher_friendly } | null,
 *     summary, description, responsibilities[], qualifications[], skills[], posted_date: 'YYYY-MM-DD', valid_through: 'YYYY-MM-DD',
 *     source_url, apply_url }
 */
import { findPlace } from './taxonomy.ts';

export const OCCUPEE_SOURCE = 'occupee';

export interface OccupeeRow {
  company_id: null; title: string; description: string; required_skills: string[]; job_type: string;
  salary_min: number; salary_max: number; city: string; district: string; vacancies: number; experience_required: number | null;
  deadline: string | null; status: 'open'; source: 'occupee'; source_url: string | null; apply_url: string | null; external_id: string;
  company_name: string | null; location_text: string | null; category: null; education_required: null; languages_required: string[];
  contact_email: null; contact_phone: null; posted_at: string | null; last_verified_at: string; description_is_summary: boolean; salary_disclosed: boolean;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : []);
const isoDate = (v: unknown): string | null => { const s = str(v); const t = s ? new Date(s).getTime() : NaN; return Number.isNaN(t) ? null : new Date(t).toISOString(); };
/** Only http(s) links are kept, so a bad value can never become a clickable script link. */
export function httpUrl(v: unknown): string | null {
  const s = str(v); if (!s) return null;
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:' ? s : null; } catch { return null; }
}

/** Maps Occupee's job-type word to the four values our database allows: full-time, part-time, internship, contract.
 *  Empty or clearly permanent -> full-time. Anything not recognised -> contract (never promises a permanent job we cannot confirm). */
export function normalizeJobType(v: unknown): string {
  const t = str(v).toLowerCase().replace(/[_\s]+/g, '-');
  if (!t || /(^|-)(full|permanent|regular)/.test(t)) return 'full-time';
  if (/part/.test(t)) return 'part-time';
  if (/intern|trainee|apprentice/.test(t)) return 'internship';
  return 'contract';
}

/** Monthly rupees only. Other pay periods and other currencies are left as "not disclosed" instead of being converted by guesswork. */
export function occupeeSalary(v: unknown): { min: number; max: number; disclosed: boolean } {
  const s = (v && typeof v === 'object' ? v : null) as Record<string, unknown> | null;
  const min = num(s?.min) ?? 0; const max = num(s?.max) ?? 0;
  const monthly = str(s?.period).toLowerCase() === 'monthly';
  const rupees = !str(s?.currency) || str(s?.currency).toUpperCase() === 'INR';
  if (!s || !monthly || !rupees || (min <= 0 && max <= 0)) return { min: 0, max: 0, disclosed: false };
  return { min: min || max, max: max || min, disclosed: true };
}

/** Returns null for a listing we cannot place within our towns, so a job in another city never appears under Moodbidri or its neighbours. */
export function occupeeRow(raw: Record<string, unknown>, fetchedAt: string): OccupeeRow | null {
  const slug = str(raw.id); const title = str(raw.title);
  if (!slug || !title) return null;
  const rawCity = str(raw.location);
  const place = findPlace(rawCity);
  if (!place) return null;

  const sal = occupeeSalary(raw.salary);
  const exp = (raw.experience && typeof raw.experience === 'object' ? raw.experience : null) as Record<string, unknown> | null;
  const expYears = exp?.fresher_friendly === true ? 0 : num(exp?.min_years);
  const body = str(raw.description) || str(raw.summary);
  const resp = list(raw.responsibilities); const qual = list(raw.qualifications);
  const description = [body, resp.length ? `Responsibilities:\n${resp.map((x) => `- ${x}`).join('\n')}` : '', qual.length ? `Qualifications:\n${qual.map((x) => `- ${x}`).join('\n')}` : ''].filter(Boolean).join('\n\n') || title;
  const apply = httpUrl(raw.apply_url); const src = httpUrl(raw.source_url);
  if (!apply && !src) return null; // an outside listing with no way to apply is not shown

  return {
    company_id: null, title: title.slice(0, 200), description, required_skills: list(raw.skills), job_type: normalizeJobType(raw.job_type),
    salary_min: sal.min, salary_max: sal.max, city: place.name, district: place.district, vacancies: 1, experience_required: expYears,
    deadline: isoDate(raw.valid_through), status: 'open', source: OCCUPEE_SOURCE, source_url: src ?? apply, apply_url: apply ?? src, external_id: slug,
    company_name: str(raw.company) || null, location_text: [rawCity, str(raw.state)].filter(Boolean).join(', ') || null,
    category: null, // Occupee uses its own category names; ours is worked out from the title and text, like every other source
    education_required: null, languages_required: [], contact_email: null, contact_phone: null,
    posted_at: isoDate(raw.posted_date), last_verified_at: fetchedAt, description_is_summary: !str(raw.description), salary_disclosed: sal.disclosed,
  };
}
