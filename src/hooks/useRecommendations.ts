import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cached } from '@/lib/cache';
import { isEntryLevel, type CandidateData } from '@/lib/profile';
import { rankCategories, type ProfileAnalysis } from '@/lib/analysis';
import { recommendResources, type Recommendation } from '@/lib/recommend';
import type { LearningProgress, LearningResource } from '@/lib/types';

export function useResources() {
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    cached('learning_resources', 300_000, async () => supabase.from('learning_resources').select('*')).then(({ data, error: e }) => {
      if (e) setError(e.message); else setResources((data as LearningResource[]) ?? []);
      setLoading(false);
    });
  }, []);
  return { resources, loading, error };
}

export function useRecommendations(data: CandidateData, analysis: ProfileAnalysis | null, userId?: string) {
  const { resources, loading, error } = useResources();
  const recs = useMemo<Recommendation[]>(() => {
    if (!resources.length) return [];
    const categoryIds = [...new Set([...(analysis?.suitableCategories.map((c) => c.id) ?? []), ...rankCategories(data).slice(0, 3).map((r) => r.cat.id)])];
    return recommendResources(resources, {
      skills: data.skills,
      skillsToLearn: analysis?.skillsToLearn.map((s) => s.skill) ?? [],
      learnInterests: data.learnInterests,
      categoryIds,
      languages: data.languages,
      entryLevel: isEntryLevel(data),
    });
  }, [resources, data, analysis]);

  // Persist the latest recommendations so they survive reloads (own rows only, via RLS).
  const key = recs.map((r) => `${r.resource.id}:${r.score}`).join('|');
  useEffect(() => {
    if (!userId || !analysis || !recs.length) return;
    (async () => {
      await supabase.from('course_recommendations').delete().eq('user_id', userId);
      await supabase.from('course_recommendations').insert(recs.slice(0, 20).map((r) => ({ user_id: userId, resource_id: r.resource.id, score: r.score, reasons: r.reasons })));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, key]);

  return { recs, loading, error, resources };
}

export function useProgress(userId?: string) {
  const [progress, setProgress] = useState<Record<string, LearningProgress>>({});
  useEffect(() => {
    if (!userId) return;
    supabase.from('learning_progress').select('*').eq('user_id', userId).then(({ data }) => {
      setProgress(Object.fromEntries(((data as LearningProgress[]) ?? []).map((p) => [p.resource_id, p])));
    });
  }, [userId]);
  async function setStatus(resourceId: string, status: LearningProgress['status'] | null) {
    if (!userId) return;
    if (status === null) {
      await supabase.from('learning_progress').delete().eq('user_id', userId).eq('resource_id', resourceId);
      setProgress((p) => { const n = { ...p }; delete n[resourceId]; return n; });
      return;
    }
    const row = { user_id: userId, resource_id: resourceId, status, progress: status === 'completed' ? 100 : status === 'in_progress' ? 50 : 0, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('learning_progress').upsert(row, { onConflict: 'user_id,resource_id' });
    if (!error) setProgress((p) => ({ ...p, [resourceId]: row as LearningProgress }));
  }
  return { progress, setStatus };
}
