/**
 * Profile analysis types plus the RULE-BASED analyser.
 *
 * The rule-based analyser is deterministic and does not use any AI. When it produces
 * the result the UI labels it "Rule-based analysis". When the `analyze-profile` edge
 * function is configured with an AI provider, its output uses the same shape and is
 * labelled with the provider and model.
 */
import { JOB_CATEGORIES, SKILL_CATALOG, normalizeSkills, educationRank } from '../../supabase/functions/_shared/taxonomy';
import type { CandidateData } from '@/lib/profile';

export interface ProfileAnalysis {
  summary: string;
  strengths: { title: string; detail: string }[];
  improvements: { title: string; detail: string }[];
  suitableCategories: { id: string; label: string; reason: string }[];
  skillsToLearn: { skill: string; reason: string }[];
  roadmap: { phase: string; title: string; actions: string[]; skills: string[] }[];
  /** Only present when the person chose to let the AI read their resume. */
  resume?: { skillsFound: string[]; tips: string[] };
}

export interface StoredAnalysis {
  analysis: ProfileAnalysis;
  engine: 'ai' | 'rules';
  model: string | null;
  generatedAt: string;
}

const FOUNDATION = ['Communication', 'Computer basics', 'Spoken English', 'Customer service'];
const categoryOfSkill = (skill: string) => SKILL_CATALOG.find((g) => g.skills.includes(skill))?.category ?? 'Other';
const list = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Which job categories fit, best first. Exposed for tests and for the recommender. */
export function rankCategories(d: Pick<CandidateData, 'skills' | 'interests' | 'learnInterests'>) {
  const mine = new Set(normalizeSkills(d.skills));
  return JOB_CATEGORIES.filter((c) => c.id !== 'other')
    .map((c) => {
      const have = c.skills.filter((s) => mine.has(s));
      const skillPart = c.skills.length ? (have.length / c.skills.length) * 60 : 0;
      const interestPart = d.interests.includes(c.id) ? 30 : 0;
      return { cat: c, have, score: skillPart + interestPart };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function analyzeRules(d: CandidateData): ProfileAnalysis {
  const skills = normalizeSkills(d.skills);
  const ranked = rankCategories(d);
  const eduRank = educationRank(d.educationLevel) ?? 0;

  // ---- strengths
  const strengths: ProfileAnalysis['strengths'] = [];
  const byGroup = new Map<string, string[]>();
  for (const s of skills) byGroup.set(categoryOfSkill(s), [...(byGroup.get(categoryOfSkill(s)) ?? []), s]);
  [...byGroup.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3).forEach(([g, ss]) =>
    strengths.push({ title: `Hands-on skills in ${g}`, detail: `You listed ${list(ss)}.` }));
  if (d.experienceYears >= 1) strengths.push({ title: 'Work experience', detail: `${d.experienceYears} year${d.experienceYears === 1 ? '' : 's'} of experience helps you stand out for entry roles.` });
  if (d.certifications.length) strengths.push({ title: 'Verified learning', detail: `You hold ${d.certifications.length} certificate${d.certifications.length === 1 ? '' : 's'}, including ${d.certifications[0].name}.` });
  if (d.languages.length >= 3) strengths.push({ title: 'Multilingual', detail: `You speak ${list(d.languages)}, useful for customer-facing work in this region.` });
  if (eduRank >= 4) strengths.push({ title: 'Higher education', detail: `${d.educationLevel}${d.fieldOfStudy ? ` in ${d.fieldOfStudy}` : ''} opens up office, accounts and teaching roles.` });

  // ---- skills to learn: user's own wish first, then gaps for the best-fit categories, then foundations
  const want: { skill: string; reason: string }[] = [];
  const push = (skill: string, reason: string) => {
    if (!skills.includes(skill) && !want.some((w) => w.skill === skill)) want.push({ skill, reason });
  };
  normalizeSkills(d.learnInterests).forEach((s) => push(s, 'You said you want to learn this.'));
  ranked.slice(0, 2).forEach(({ cat }) => cat.skills.forEach((s) => push(s, `Often needed in ${cat.label} jobs.`)));
  const wantsOffice = ranked.some((r) => ['office_computer', 'front_office', 'accounting'].includes(r.cat.id)) || d.interests.some((i) => ['office_computer', 'front_office', 'accounting'].includes(i));
  FOUNDATION.forEach((s) => {
    if (s === 'Computer basics' && !wantsOffice && eduRank >= 2) return;
    push(s, s === 'Spoken English' ? 'Helps in interviews and customer-facing roles.' : s === 'Computer basics' ? 'Almost every office, billing or shop job uses a computer or phone app.' : 'A foundation skill employers look for in almost every role.');
  });
  const skillsToLearn = want.slice(0, 6);

  // ---- improvements (plain advice, each tied to something in the profile)
  const improvements: ProfileAnalysis['improvements'] = [];
  skillsToLearn.slice(0, 3).forEach((w) => improvements.push({ title: `Build ${w.skill}`, detail: w.reason }));
  if (d.certifications.length === 0) improvements.push({ title: 'Add a certificate', detail: 'A short certificate in your strongest skill makes your profile easier to trust.' });
  if (!d.languages.some((l) => l.toLowerCase() === 'english')) improvements.push({ title: 'Basic English', detail: 'Basic spoken English widens the jobs you can apply for.' });
  if (!d.resume) improvements.push({ title: 'Optional: add a resume', detail: 'Not needed for most local jobs, but helpful for office and technical roles.' });

  // ---- categories
  const suitableCategories = ranked.slice(0, 4).map(({ cat, have }) => ({
    id: cat.id, label: cat.label,
    reason: [have.length ? `You have ${list(have)}` : '', d.interests.includes(cat.id) ? 'you picked this category' : ''].filter(Boolean).join('; ') + '.',
  }));

  // ---- summary
  const top = [...byGroup.keys()].slice(0, 2);
  const parts: string[] = [];
  parts.push(`${d.name ? d.name.split(' ')[0] : 'You'} ${skills.length ? `listed ${skills.length} skill${skills.length === 1 ? '' : 's'}${top.length ? `, mainly in ${list(top)}` : ''}` : 'have not added skills yet'}.`);
  if (d.educationLevel) parts.push(`Education: ${d.educationLevel}${d.studyStatus === 'studying' ? ' (currently studying)' : ''}.`);
  if (d.languages.length) parts.push(`Languages: ${list(d.languages)}.`);
  if (suitableCategories.length) parts.push(`Best-fit job areas: ${list(suitableCategories.slice(0, 3).map((c) => c.label))}.`);

  // ---- roadmap
  const s1 = skillsToLearn.slice(0, 2).map((s) => s.skill);
  const s2 = skillsToLearn.slice(2, 4).map((s) => s.skill);
  const roadmap: ProfileAnalysis['roadmap'] = [
    { phase: 'Next 30 days', title: 'Get job-ready', skills: s1,
      actions: [s1.length ? `Start a free course for ${list(s1)}.` : 'Review and update your profile.', 'Apply to 3 to 5 suitable jobs each week.'] },
    { phase: '1 to 3 months', title: 'Add a second strength', skills: s2,
      actions: [s2.length ? `Learn ${list(s2)}.` : 'Practise your strongest skill every week.', d.certifications.length ? 'Keep applying and track replies.' : 'Finish one course that gives a certificate and add it to your profile.'] },
    { phase: '3 to 6 months', title: 'Grow', skills: [],
      actions: ['Ask for more responsibility or a better role.', suitableCategories[0] ? `Look for higher-paying roles in ${suitableCategories[0].label}.` : 'Explore new job categories that match your growing skills.'] },
  ];

  return { summary: parts.join(' '), strengths, improvements, suitableCategories, skillsToLearn, roadmap };
}

/** Validate/normalise a JSON object (from the AI function) into ProfileAnalysis, or null if unusable. */
export function coerceAnalysis(x: unknown): ProfileAnalysis | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  type R = Record<string, unknown>;
  const arr = (v: unknown): R[] => (Array.isArray(v) ? (v as R[]) : []);
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  if (!str(o.summary)) return null;
  const rz = o.resume && typeof o.resume === 'object' ? (o.resume as R) : null;
  const validCats = new Map(JOB_CATEGORIES.map((c) => [c.id, c.label]));
  return {
    summary: str(o.summary),
    strengths: arr(o.strengths).map((s) => ({ title: str(s.title), detail: str(s.detail) })).filter((s) => s.title),
    improvements: arr(o.improvements).map((s) => ({ title: str(s.title), detail: str(s.detail) })).filter((s) => s.title),
    suitableCategories: arr(o.suitableCategories).map((c) => ({ id: str(c.id), label: validCats.get(str(c.id)) ?? '', reason: str(c.reason) })).filter((c) => c.label),
    skillsToLearn: arr(o.skillsToLearn).map((s) => ({ skill: str(s.skill), reason: str(s.reason) })).filter((s) => s.skill),
    roadmap: arr(o.roadmap).map((r) => ({ phase: str(r.phase), title: str(r.title), actions: strs(r.actions), skills: strs(r.skills) })).filter((r) => r.phase),
    ...(rz ? { resume: { skillsFound: strs(rz.skillsFound).slice(0, 30), tips: strs(rz.tips).slice(0, 6) } } : {}),
  };
}
