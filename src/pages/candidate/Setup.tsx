import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import Logo from '@/components/Logo';
import { EMPTY_CANDIDATE, loadCandidate, saveCandidate, type CandidateData } from '@/lib/profile';
import { STEP_COMPONENTS, STEP_TITLES, validateStep } from '@/components/profile/SetupSteps';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

/** 7-step profile setup. Progress is saved after every step so users can leave and resume. */
export default function CandidateSetup() {
  const { session, profile, loading, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<CandidateData>(EMPTY_CANDIDATE);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    loadCandidate(userId, session?.user.email ?? '').then(({ data: d, setupStep }) => {
      if (!alive) return;
      setData(d); setStep(Math.min(setupStep, STEP_TITLES.length - 1)); setReady(true);
    });
    return () => { alive = false; };
  }, [userId, session?.user.email]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  if (!session || !profile) return <Navigate to="/login" replace />;
  if (profile.role !== 'candidate') return <Navigate to="/" replace />;
  if (!ready) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;

  const Step = STEP_COMPONENTS[step];
  const last = step === STEP_TITLES.length - 1;
  const patch = (p: Partial<CandidateData>) => { setData((d) => ({ ...d, ...p })); setError(null); };

  async function persist(next: number, done = false) {
    setSaving(true);
    const err = await saveCandidate(userId!, data, { setupStep: next, setupCompleted: done || undefined });
    if (err) { setSaving(false); showToast(`Could not save: ${err}`, 'error'); return false; }
    if (done) {
      const { error: e } = await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', userId!);
      if (e) { setSaving(false); showToast(e.message, 'error'); return false; }
      await refreshProfile();
    }
    setSaving(false);
    return true;
  }

  async function next() {
    const v = validateStep(step, data);
    if (v) return setError(v);
    if (last) { if (await persist(step, true)) navigate('/candidate/analysis', { replace: true }); return; }
    if (await persist(step + 1)) setStep(step + 1);
  }

  async function back() {
    if (step === 0) return;
    if (await persist(step - 1)) setStep(step - 1);
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between"><Logo /><span className="text-sm text-gray-500">Step {step + 1} of {STEP_TITLES.length}</span></div>
      <div className="mb-6" role="progressbar" aria-valuemin={1} aria-valuemax={STEP_TITLES.length} aria-valuenow={step + 1} aria-label="Profile setup progress">
        <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
          <div className="h-full rounded-full bg-primary-700 transition-all dark:bg-accent-500" style={{ width: `${((step + 1) / STEP_TITLES.length) * 100}%` }} />
        </div>
        <ol className="mt-3 hidden justify-between text-xs sm:flex">
          {STEP_TITLES.map((t, i) => (
            <li key={t} className={cn('flex items-center gap-1', i === step ? 'font-semibold text-primary-800 dark:text-accent-400' : 'text-gray-500')}>
              {i < step ? <Check className="h-3 w-3" /> : <span>{i + 1}.</span>} {t}
            </li>
          ))}
        </ol>
      </div>
      <div className="card !p-6 sm:!p-8">
        <h1 className="mb-1 text-xl font-bold text-gray-900 dark:text-white">{STEP_TITLES[step]}</h1>
        <p className="mb-6 text-sm text-gray-500">{step >= 5 ? 'Optional step. You can skip it.' : 'Fields marked * are required.'}</p>
        <Step data={data} onChange={patch} userId={userId!} />
        {error && <p role="alert" className="mt-4 text-sm font-medium text-error-600">{error}</p>}
        <div className="mt-8 flex items-center justify-between">
          <button type="button" className="btn-secondary" onClick={back} disabled={step === 0 || saving}><ArrowLeft className="h-4 w-4" /> Back</button>
          <button type="button" className="btn-primary" onClick={next} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {last ? 'Finish and see my analysis' : step >= 5 ? 'Next (or skip)' : 'Next'} {!last && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
