import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useCandidate } from '@/hooks/useCandidate';
import { useAnalysis } from '@/hooks/useAnalysis';
import { useToast } from '@/context/ToastContext';
import { saveCandidate } from '@/lib/profile';
import { SkillsStep, InterestsStep } from '@/components/profile/SetupSteps';

/** Skills overview: edit what you have, what you want to learn, and see what the analysis suggests. */
export default function Skills() {
  const { data, setData, loading, userId, reload } = useCandidate();
  const { result } = useAnalysis(userId, data, !loading);
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  if (loading || !userId) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  const patch = (p: Partial<typeof data>) => setData((d) => ({ ...d, ...p }));
  async function save() {
    setSaving(true); const e = await saveCandidate(userId!, data); setSaving(false);
    if (e) return showToast(`Could not save: ${e}`, 'error');
    showToast('Skills saved.', 'success'); reload();
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My skills</h1>
      {result && result.analysis.skillsToLearn.length > 0 && (
        <section className="card"><h2 className="mb-2 font-semibold">Suggested skills to build</h2>
          <ul className="space-y-1 text-sm">{result.analysis.skillsToLearn.map((s) => <li key={s.skill}><span className="font-medium">{s.skill}</span> <span className="text-gray-500">– {s.reason}</span></li>)}</ul>
          <Link to="/courses" className="mt-3 inline-block text-sm text-primary-700 hover:underline dark:text-accent-400">Find courses for these</Link></section>
      )}
      <section className="card"><h2 className="mb-4 font-semibold">Skills I have</h2><SkillsStep data={data} onChange={patch} userId={userId} /></section>
      <section className="card"><h2 className="mb-4 font-semibold">Interests and skills to learn</h2><InterestsStep data={data} onChange={patch} userId={userId} /></section>
      <button className="btn-primary" onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Save skills</button>
    </div>
  );
}
