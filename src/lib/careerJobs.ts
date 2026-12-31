import { enrichJob, matchJob } from './matching';
import { findPlace, normalizeSkills } from '../../supabase/functions/_shared/taxonomy';
import type { CandidateData } from './profile';
import type { Job } from './types';

const TOWNS = ['Moodbidri', 'Mangaluru', 'Udupi', 'Karkala'];

/** Real open jobs for the Career Agent: non-IT first, then Moodbidri, Mangaluru, Udupi, Karkala, then best match. */
export function careerJobs(jobs: Job[], c: CandidateData, limit = 8, now = Date.now()) {
  const mine = new Set(normalizeSkills(c.skills).map((s) => s.toLowerCase()));
  return jobs
    .filter((job) => job.status === 'open' && (!job.deadline || new Date(job.deadline).getTime() >= now - 86_400_000))
    .map((job) => {
      const e = enrichJob(job);
      const town = findPlace([job.city, job.location_text].filter(Boolean).join(', '))?.name ?? null;
      const i = town ? TOWNS.indexOf(town) : -1;
      return {
        job, town, education: e.education,
        it: e.category === 'it_digital',
        townRank: i < 0 ? TOWNS.length : i,
        have: e.skills.filter((s) => mine.has(s.toLowerCase())),
        missing: e.skills.filter((s) => !mine.has(s.toLowerCase())),
        match: matchJob(job, c),
      };
    })
    .sort((a, b) => Number(a.it) - Number(b.it) || a.townRank - b.townRank || (b.match.score ?? -1) - (a.match.score ?? -1))
    .slice(0, limit);
}

export function youtubeSearch(skill: string, lang: string) {
  const inLang = lang === 'kn' ? ' Kannada' : lang === 'hi' ? ' Hindi' : '';
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${skill} course for beginners${inLang}`)}`;
}
