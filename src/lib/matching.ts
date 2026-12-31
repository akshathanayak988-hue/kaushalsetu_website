/**
 * Job <-> candidate matching.
 *
 * The score is a weighted average of the components below. A component is only
 * counted when BOTH sides have data for it, so a job that does not state its
 * education or experience is not penalised for it. The result is therefore
 * "how well does what we know about you fit what we know about the job".
 *
 *   component       weight   value (0..1)
 *   skills            35     share of the job's skills the candidate has
 *   location          20     distance tier between candidate town and job town
 *   interests         10     1 if the job's category is one the candidate picked
 *   education         10     1 if candidate level >= required, 0.5 if one level below, else 0
 *   experience        10     min(1, candidate years / required years)
 *   certifications    10     1 if a certificate name matches the job's skills/category
 *   languages          5     share of languages named in the job that the candidate speaks
 *
 * A percentage is shown only when components worth at least MIN_WEIGHT (40) points of
 * weight could be computed (e.g. skills + location). Otherwise the score is null and the
 * UI says there is not enough information. The same breakdown is shown to the user.
 */
import {
  JOB_CATEGORIES, PLACES, distanceKm, educationRank, findPlace, inferCategory, inferSkills, normalizeSkills,
  detectLanguages, inferEducation, inferExperienceYears, type Place,
} from '../../supabase/functions/_shared/taxonomy';
import type { Job } from '@/lib/types';
import type { CandidateData } from '@/lib/profile';

export const MATCH_WEIGHTS = { skills: 35, location: 20, interests: 10, education: 10, experience: 10, certifications: 10, languages: 5 } as const;
export const MIN_WEIGHT = 40;

export interface MatchComponent {
  key: keyof typeof MATCH_WEIGHTS;
  label: string;
  weight: number;
  value: number; // 0..1
  detail: string;
}

export interface MatchResult {
  /** 0-100, or null when there is not enough information to compute a fair score. */
  score: number | null;
  components: MatchComponent[];
  /** Components that could not be computed, with the reason. */
  skipped: { label: string; reason: string }[];
}

/** Fill in fields the job row does not carry, using the same rules the sync uses. */
export function enrichJob(job: Job) {
  const text = `${job.title}. ${job.description}`;
  const stored = job.required_skills?.length ? normalizeSkills(job.required_skills) : null;
  return {
    category: job.category ?? inferCategory(job.title, job.description),
    skills: stored ?? inferSkills(job.title, job.description),
    education: job.education_required ?? inferEducation(text),
    experience: job.source === 'employer' ? job.experience_required : job.experience_required ?? inferExperienceYears(text),
    languages: job.languages_required?.length ? job.languages_required : detectLanguages(text),
  };
}

export function locationValue(candidateText: string, job: Job): { value: number; detail: string } | null {
  const jobText = [job.city, job.location_text, job.district].filter(Boolean).join(', ');
  if (!jobText) return null;
  if (/\b(remote|work from home|wfh)\b/i.test(jobText) || /\b(remote|work from home)\b/i.test(job.title)) {
    return { value: 0.6, detail: 'Remote or work-from-home' };
  }
  const a: Place | null = findPlace(candidateText);
  const b: Place | null = findPlace(jobText);
  if (a && b) {
    const km = distanceKm(a, b);
    const v = km <= 5 ? 1 : km <= 15 ? 0.85 : km <= 30 ? 0.65 : km <= 60 ? 0.4 : 0.1;
    return { value: v, detail: a.name === b.name ? `Same town (${b.name})` : `${b.name} is about ${Math.round(km)} km from ${a.name}` };
  }
  const ja = (job.district ?? '').toLowerCase();
  const pa = a?.district.toLowerCase();
  if (pa && ja && pa === ja) return { value: 0.5, detail: `Same district (${job.district})` };
  if (!a) return null;
  return { value: 0.1, detail: `${jobText} is outside your area or could not be placed on the map` };
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

export function matchJob(job: Job, c: Pick<CandidateData, 'skills' | 'interests' | 'educationLevel' | 'experienceYears' | 'languages' | 'city' | 'district' | 'certifications'>): MatchResult {
  const e = enrichJob(job);
  const comps: MatchComponent[] = [];
  const skipped: { label: string; reason: string }[] = [];
  const mine = new Set(normalizeSkills(c.skills).map((s) => s.toLowerCase()));

  // skills
  if (e.skills.length && mine.size) {
    const have = e.skills.filter((s) => mine.has(s.toLowerCase()));
    comps.push({ key: 'skills', label: 'Skills', weight: MATCH_WEIGHTS.skills, value: have.length / e.skills.length,
      detail: have.length ? `You have ${have.join(', ')} (${have.length} of ${e.skills.length} skills)` : `Job needs ${e.skills.join(', ')}; none on your profile` });
  } else skipped.push({ label: 'Skills', reason: e.skills.length ? 'You have not added skills' : 'The listing does not mention specific skills' });

  // location
  const loc = locationValue([c.city, c.district].filter(Boolean).join(', '), job);
  if (loc) comps.push({ key: 'location', label: 'Location', weight: MATCH_WEIGHTS.location, value: loc.value, detail: loc.detail });
  else skipped.push({ label: 'Location', reason: 'Your town or the job town is not known' });

  // interests
  if (c.interests.length) {
    const hit = c.interests.includes(e.category);
    comps.push({ key: 'interests', label: 'Interests', weight: MATCH_WEIGHTS.interests, value: hit ? 1 : 0,
      detail: hit ? 'Matches a job category you picked' : 'Not one of the categories you picked' });
  } else skipped.push({ label: 'Interests', reason: 'You have not picked job categories' });

  // education
  const need = educationRank(e.education);
  const have = educationRank(c.educationLevel);
  if (need !== null && have !== null) {
    const v = have >= need ? 1 : have === need - 1 ? 0.5 : 0;
    comps.push({ key: 'education', label: 'Education', weight: MATCH_WEIGHTS.education, value: v,
      detail: have >= need ? `Meets "${e.education}"` : `Asks for "${e.education}", you have "${c.educationLevel}"` });
  } else skipped.push({ label: 'Education', reason: need === null ? 'The listing does not state a required education' : 'You have not added education' });

  // experience
  if (e.experience !== null && e.experience !== undefined) {
    const v = e.experience <= 0 ? 1 : Math.min(1, c.experienceYears / e.experience);
    comps.push({ key: 'experience', label: 'Experience', weight: MATCH_WEIGHTS.experience, value: v,
      detail: e.experience <= 0 ? 'No experience needed' : `Needs ${e.experience} yr, you have ${c.experienceYears} yr` });
  } else skipped.push({ label: 'Experience', reason: 'The listing does not state experience' });

  // certifications
  if (c.certifications.length) {
    const cat = JOB_CATEGORIES.find((x) => x.id === e.category);
    const targets = new Set([...e.skills, ...(cat?.skills ?? [])].flatMap((s) => words(s)));
    const hit = c.certifications.find((cert) => words(cert.name).some((w) => targets.has(w)));
    comps.push({ key: 'certifications', label: 'Certifications', weight: MATCH_WEIGHTS.certifications, value: hit ? 1 : 0,
      detail: hit ? `"${hit.name}" is relevant` : 'None of your certificates look related' });
  } else skipped.push({ label: 'Certifications', reason: 'You have not added certificates' });

  // languages
  if (e.languages.length && c.languages.length) {
    const mineL = new Set(c.languages.map((l) => l.toLowerCase()));
    const ok = e.languages.filter((l) => mineL.has(l.toLowerCase()));
    comps.push({ key: 'languages', label: 'Languages', weight: MATCH_WEIGHTS.languages, value: ok.length / e.languages.length,
      detail: `Listing mentions ${e.languages.join(', ')}; you speak ${ok.length ? ok.join(', ') : 'none of them'}` });
  } else skipped.push({ label: 'Languages', reason: e.languages.length ? 'You have not added languages' : 'The listing does not mention languages' });

  const totalW = comps.reduce((s, x) => s + x.weight, 0);
  if (totalW < MIN_WEIGHT) return { score: null, components: comps, skipped };
  const score = Math.round((100 * comps.reduce((s, x) => s + x.weight * x.value, 0)) / totalW);
  return { score, components: comps, skipped };
}

/** Sort best match first; jobs without a score go last, newest first inside each group. */
export function rankJobs<T extends { job: Job; match: MatchResult }>(items: T[]): T[] {
  const t = (j: Job) => new Date(j.posted_at ?? j.created_at).getTime();
  return [...items].sort((a, b) => {
    const sa = a.match.score ?? -1;
    const sb = b.match.score ?? -1;
    return sb - sa || t(b.job) - t(a.job);
  });
}

export { PLACES };
