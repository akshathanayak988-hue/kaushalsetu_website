/**
 * Course recommendations. Only resources that exist in the verified `learning_resources`
 * table are ever recommended. Scoring (documented, deterministic):
 *   +40  per skill the resource teaches that is on the user's skills-to-learn list (max 80)
 *   +25  per skill the resource teaches that the user said they want to learn (max 50)
 *   +15  per skill that fits the user's best-fit job categories and is not yet owned (max 30)
 *   -30  when the resource only teaches skills the user already has
 *   +15 / -20  entry-level resource for an entry-level user / non-entry resource for an entry-level user
 *   +10  free resource for an entry-level user
 *   +20 / -10  resource offered in a language the user speaks other than English / English-only for a user without English
 * A resource needs at least one skill-based point to be recommended.
 */
import { JOB_CATEGORIES, normalizeSkills } from '../../supabase/functions/_shared/taxonomy';
import type { LearningResource } from '@/lib/types';

export interface RecContext {
  skills: string[];
  skillsToLearn: string[];
  learnInterests: string[];
  categoryIds: string[];
  languages: string[];
  entryLevel: boolean;
}

export interface Recommendation { resource: LearningResource; score: number; reasons: string[] }

export const isFreeish = (r: LearningResource) => r.cost_type !== 'paid';

export function recommendResources(resources: LearningResource[], ctx: RecContext): Recommendation[] {
  const have = new Set(normalizeSkills(ctx.skills));
  const toLearn = new Set(normalizeSkills(ctx.skillsToLearn));
  const wants = new Set(normalizeSkills(ctx.learnInterests));
  const catSkills = new Set(ctx.categoryIds.flatMap((id) => JOB_CATEGORIES.find((c) => c.id === id)?.skills ?? []).filter((s) => !have.has(s)));
  const speaksEnglish = ctx.languages.some((l) => l.toLowerCase() === 'english');
  const nonEnglish = ctx.languages.filter((l) => l.toLowerCase() !== 'english');

  const out: Recommendation[] = [];
  for (const r of resources) {
    const taught = normalizeSkills(r.skills);
    const hitLearn = taught.filter((s) => toLearn.has(s));
    const hitWant = taught.filter((s) => wants.has(s));
    const hitCat = taught.filter((s) => catSkills.has(s));
    const skillScore = Math.min(80, hitLearn.length * 40) + Math.min(50, hitWant.length * 25) + Math.min(30, hitCat.length * 15);
    if (skillScore === 0) continue;

    let score = skillScore;
    const reasons: string[] = [];
    if (hitLearn.length) reasons.push(`Teaches ${hitLearn.join(', ')}, which is on your skills-to-learn list.`);
    if (hitWant.length) reasons.push(`Matches your interest in learning ${hitWant.join(', ')}.`);
    if (hitCat.length && !hitLearn.length) reasons.push(`Builds ${hitCat.join(', ')} for your best-fit job areas.`);
    if (taught.length && taught.every((s) => have.has(s))) { score -= 30; reasons.push('You already list these skills, so this is for deeper practice.'); }
    if (ctx.entryLevel) {
      if (r.entry_level) { score += 15; reasons.push('Beginner friendly.'); } else score -= 20;
      if (isFreeish(r) && r.cost_type !== 'varies') { score += 10; reasons.push(r.cost_type === 'free' ? 'Free to learn.' : 'Free to learn (certificate may cost extra).'); }
    }
    const shared = r.languages.filter((l) => nonEnglish.some((n) => n.toLowerCase() === l.toLowerCase()));
    if (!speaksEnglish && r.languages.length && shared.length) { score += 20; reasons.push(`Available in ${shared.join(', ')}.`); }
    else if (!speaksEnglish && r.languages.every((l) => l.toLowerCase() === 'english')) { score -= 10; reasons.push('Taught in English only.'); }
    out.push({ resource: r, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}
