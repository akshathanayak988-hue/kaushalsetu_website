/**
 * Skill gap from REAL jobs. Nothing here is guessed or AI-made: it counts the skills that open jobs near you ask for
 * (the skills stored on the job, or found in its title and text by the rules in taxonomy.ts) and removes the ones you already have.
 *
 * Which jobs are counted: open, not past their deadline, and not asking for a higher education level than the person has
 * (an unknown level on either side counts the job in). Result: the skills missing most often, each with how many jobs ask for it,
 * a few example job titles, and up to two verified courses from `learning_resources` that teach that skill.
 */
import type { Job, LearningResource } from '@/lib/types';
import { enrichJob } from '@/lib/matching';
import { isExpired } from '@/lib/jobFilters';
import { educationRank, normalizeSkills } from '../../supabase/functions/_shared/taxonomy';

export interface GapItem { skill: string; jobs: number; titles: string[]; courses: LearningResource[] }
export interface SkillGap { considered: number; items: GapItem[] }

interface Who { skills: string[]; educationLevel: string }

export function computeSkillGap(jobs: Job[], who: Who, now = Date.now(), limit = 8): SkillGap {
  const have = new Set(normalizeSkills(who.skills));
  const myEdu = educationRank(who.educationLevel);
  const tally = new Map<string, { jobs: number; titles: string[] }>();
  let considered = 0;
  for (const job of jobs) {
    if (job.status !== 'open' || isExpired(job, now)) continue;
    const e = enrichJob(job);
    const need = educationRank(e.education);
    if (need !== null && myEdu !== null && need > myEdu) continue; // asks for more education than the person has
    considered++;
    for (const skill of new Set(e.skills)) {
      if (have.has(skill)) continue;
      const t = tally.get(skill) ?? { jobs: 0, titles: [] };
      t.jobs++;
      if (t.titles.length < 3 && !t.titles.includes(job.title)) t.titles.push(job.title);
      tally.set(skill, t);
    }
  }
  const items = [...tally.entries()]
    .map(([skill, t]) => ({ skill, jobs: t.jobs, titles: t.titles, courses: [] as LearningResource[] }))
    .sort((a, b) => b.jobs - a.jobs || a.skill.localeCompare(b.skill))
    .slice(0, limit);
  return { considered, items };
}

/** Verified courses that teach a skill: real courses before platforms and centre finders, free and beginner-friendly first. */
export function coursesForSkill(resources: LearningResource[], skill: string, max = 2): LearningResource[] {
  const rank = (r: LearningResource) => (r.kind === 'course' ? 0 : r.kind === 'platform' ? 1 : 2) * 10 + (r.cost_type === 'paid' ? 3 : 0) + (r.entry_level ? 0 : 2);
  return resources.filter((r) => normalizeSkills(r.skills).includes(skill)).sort((a, b) => rank(a) - rank(b)).slice(0, max);
}

export function withCourses(gap: SkillGap, resources: LearningResource[]): SkillGap {
  return { ...gap, items: gap.items.map((i) => ({ ...i, courses: coursesForSkill(resources, i.skill) })) };
}
