import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Save, ChevronDown } from 'lucide-react';
import { useCandidate } from '@/hooks/useCandidate';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { STEP_COMPONENTS, STEP_TITLES, validateStep } from '@/components/profile/SetupSteps';
import { profileCompletion, saveCandidate } from '@/lib/profile';
import { cn } from '@/lib/utils';

/** Edit any section of the profile. Each section saves on its own. */
export default function CandidateProfile() {
  const { data, setData, loading, userId, reload } = useCandidate();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (loading || !userId) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  const c = profileCompletion(data);

  async function save(i: number) {
    const v = validateStep(i, data);
    if (v) return setErr(v);
    setErr(null); setSaving(true);
    const e = await saveCandidate(userId!, data);
    setSaving(false);
    if (e) return showToast(`Could not save: ${e}`, 'error');
    showToast(`${STEP_TITLES[i]} saved.`, 'success');
    await refreshProfile(); await reload();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-2"><h1 className="text-2xl font-bold text-gray-900 dark:text-white">My profile</h1>
        <Link to="/candidate/analysis" className="text-sm text-primary-700 hover:underline dark:text-accent-400">View my analysis</Link></div>
      <div><div className="mb-1 flex justify-between text-sm"><span>Profile completion</span><span className="font-medium">{c.percent}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"><div className="h-full bg-primary-700 dark:bg-accent-500" style={{ width: `${c.percent}%` }} /></div>
        {c.missing.length > 0 && <p className="mt-1 text-xs text-gray-500">Still to add: {c.missing.join(', ')}</p>}</div>
      {STEP_TITLES.map((t, i) => {
        const Section = STEP_COMPONENTS[i];
        const isOpen = open === i;
        return (
          <section key={t} className="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <button className="flex w-full items-center justify-between p-4 text-left font-semibold" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : i); setErr(null); }}>
              {t}<ChevronDown className={cn('h-5 w-5 transition-transform', isOpen && 'rotate-180')} /></button>
            {isOpen && (
              <div className="border-t border-gray-100 p-4 dark:border-gray-800">
                <Section data={data} onChange={(p) => { setData((d) => ({ ...d, ...p })); setErr(null); }} userId={userId} />
                {err && <p role="alert" className="mt-3 text-sm font-medium text-error-600">{err}</p>}
                {i < 5 && <button className="btn-primary mt-5" onClick={() => save(i)} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save {t.toLowerCase()}</button>}
                {i >= 5 && <p className="mt-3 text-xs text-gray-500">Changes here are saved as soon as you make them.</p>}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
