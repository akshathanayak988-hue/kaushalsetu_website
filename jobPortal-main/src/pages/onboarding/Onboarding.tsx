import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2, MapPin, LocateFixed } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import Logo from '@/components/Logo';
import { gsap, ease, prefersReducedMotion } from '@/lib/motion';
import { stepsByRole, experienceOptions, type Answers, type Step } from '@/lib/onboarding';
import { cn } from '@/lib/utils';

const STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other',
];

function dashboardFor(role: string) {
  return role === 'admin' ? '/admin/dashboard' : `/${role}/dashboard`;
}

export default function Onboarding() {
  const { profile, session, loading, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const role = profile?.role ?? 'candidate';
  const steps = useMemo(() => stepsByRole[role] ?? [], [role]);

  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Answers>({});
  const [saving, setSaving] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const step = steps[index];

  // Slide the stage and stagger its options in on every step change.
  useLayoutEffect(() => {
    if (!stageRef.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(stageRef.current, { x: 36 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease });
      gsap.fromTo('[data-reveal]', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease, stagger: 0.03, delay: 0.08 });
    }, stageRef);
    return () => ctx.revert();
  }, [index, dir]);

  useEffect(() => {
    if (!barRef.current) return;
    const pct = steps.length ? ((index + 1) / steps.length) * 100 : 0;
    if (prefersReducedMotion()) barRef.current.style.width = `${pct}%`;
    else gsap.to(barRef.current, { width: `${pct}%`, duration: 0.5, ease });
  }, [index, steps.length]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  if (!session) return <Navigate to="/" replace />;
  if (!profile) return <Navigate to="/" replace />;
  if (role === 'candidate' && profile.onboarding_completed === false) return <Navigate to="/candidate/setup" replace />;
  if (steps.length === 0 || profile.onboarding_completed !== false) return <Navigate to={dashboardFor(role)} replace />;

  const picked = (id: string) => (answers[id] as string[] | undefined) ?? [];
  const count = step.kind === 'multi' || step.kind === 'single' ? picked(step.id).length : 0;
  const min = step.min ?? 0;
  const remaining = Math.max(0, min - count);
  const canContinue = remaining === 0;
  const isLast = index === steps.length - 1;

  function toggle(s: Step, value: string) {
    const current = picked(s.id);
    if (s.kind === 'single') return setAnswers({ ...answers, [s.id]: [value] });
    setAnswers({ ...answers, [s.id]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] });
  }

  function go(next: number) {
    setDir(next > index ? 1 : -1);
    setIndex(next);
  }

  async function finish(final: Answers) {
    if (!session || !profile) return;
    setSaving(true);
    const loc = final.location;
    const { error } = await supabase
      .from('profiles')
      .update({
        ...(loc?.city ? { city: loc.city } : {}),
        ...(loc?.district ? { district: loc.district } : {}),
        ...(loc?.state ? { state: loc.state } : {}),
        ...(loc?.pincode ? { pincode: loc.pincode } : {}),
        preferences: final,
        onboarding_completed: true,
      })
      .eq('id', session.user.id);

    if (error) {
      setSaving(false);
      showToast(`Could not save your answers: ${error.message}`, 'error');
      return;
    }

    if (profile.role === 'candidate') {
      const exp = experienceOptions.find((o) => o.value === (final.experience as string[] | undefined)?.[0]);
      const jobTypes = (final.jobTypes as string[] | undefined) ?? [];
      const intro = final.intro;
      const { error: cpError } = await supabase.from('candidate_profiles').upsert(
        {
          user_id: session.user.id,
          skills: (final.skills as string[] | undefined) ?? [],
          education: (final.education as string[] | undefined)?.[0] ?? null,
          experience_years: exp?.years ?? 0,
          preferred_job_type: jobTypes[0] ?? null,
          preferred_locations: loc?.city ? [loc.city] : [],
          languages: (final.languages as string[] | undefined) ?? [],
          bio: intro ? [intro.title, intro.about].filter(Boolean).join('\n\n') || null : null,
        },
        { onConflict: 'user_id' }
      );
      if (cpError) showToast('Saved, but your skills could not be added to your profile. You can add them there.', 'info');
    }

    await refreshProfile();
    showToast('You are all set', 'success');
    navigate(dashboardFor(profile.role), { replace: true });
  }

  function next() {
    if (isLast) void finish(answers);
    else go(index + 1);
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-gray-50 dark:bg-transparent">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 pt-5">
        <Logo to="/" />
        <button type="button" onClick={() => void finish(answers)} disabled={saving} className="text-sm font-medium text-gray-500 underline-offset-4 hover:text-gray-900 hover:underline dark:hover:text-white">
          Skip setup
        </button>
      </header>

      <div className="mx-auto mt-6 w-full max-w-2xl px-5">
        <div className="h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1} aria-label="Setup progress">
          <div ref={barRef} className="h-full rounded-full bg-accent-500" style={{ width: 0 }} />
        </div>
        <p className="mt-2 text-xs font-medium uppercase tracking-wider text-gray-500">Step {index + 1} of {steps.length}</p>
      </div>

      <main className="mx-auto w-full max-w-2xl flex-1 overflow-x-hidden px-5 pb-6 pt-8">
        <div ref={stageRef} key={step.id}>
          <h1 className="font-display text-3xl font-semibold leading-tight text-gray-900 dark:text-white sm:text-4xl">{step.title}</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">{step.subtitle}</p>

          <div className="mt-8">
            {step.kind === 'location' && <LocationStep answers={answers} setAnswers={setAnswers} onDone={() => go(index + 1)} />}
            {(step.kind === 'multi' || step.kind === 'single') && step.options && (
              <div
                role={step.kind === 'single' ? 'radiogroup' : 'group'}
                aria-label={step.title}
                className={cn('grid gap-3', step.options.length > 6 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}
              >
                {step.options.map((o) => {
                  const on = picked(step.id).includes(o.value);
                  const Icon = o.icon;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      data-reveal
                      role={step.kind === 'single' ? 'radio' : undefined}
                      aria-checked={step.kind === 'single' ? on : undefined}
                      aria-pressed={step.kind === 'multi' ? on : undefined}
                      onClick={() => toggle(step, o.value)}
                      className="choice"
                    >
                      <Icon className={cn('h-5 w-5 shrink-0', on ? 'text-primary-700 dark:text-accent-400' : 'text-gray-400')} />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{o.label}</span>
                        {o.hint && <span className="block text-xs font-normal text-gray-500">{o.hint}</span>}
                      </span>
                      {on && <Check className="h-4 w-4 shrink-0 text-primary-700 dark:text-accent-400" />}
                    </button>
                  );
                })}
              </div>
            )}
            {step.kind === 'intro' && <IntroStep name={profile.name} role={role} answers={answers} setAnswers={setAnswers} />}
          </div>
        </div>
      </main>

      {step.kind !== 'location' && (
        <footer className="sticky bottom-0 border-t border-gray-200 bg-gray-50/90 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <div className="mx-auto w-full max-w-2xl px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {min > 0 && !canContinue && (
              <p className="mb-2 text-center text-sm text-gray-500" aria-live="polite">
                Select at least {remaining} more {remaining === 1 ? 'option' : 'options'} to continue
              </p>
            )}
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => go(index - 1)} className="btn-secondary px-4" aria-label="Back">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={next} disabled={!canContinue || saving} className="btn-primary h-12 flex-1 text-base">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isLast ? 'Finish' : 'Continue'}
                {!saving && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
            {min === 0 && (
              <button type="button" onClick={next} className="mt-3 block w-full text-center text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white">
                Skip for now
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}

function LocationStep({ answers, setAnswers, onDone }: { answers: Answers; setAnswers: (a: Answers) => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [form, setForm] = useState({ city: '', district: '', state: 'Karnataka', pincode: '' });
  const [note, setNote] = useState('');

  async function detect() {
    if (!('geolocation' in navigator)) {
      setNote('Your browser does not support location. Enter it below instead.');
      setManual(true);
      return;
    }
    setBusy(true);
    setNote('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const j = await res.json();
          const a = j.address ?? {};
          const found = {
            city: a.city || a.town || a.village || a.suburb || '',
            district: a.state_district || a.county || '',
            state: a.state || '',
            pincode: a.postcode || '',
          };
          setForm(found);
          setNote('We found this. Please check it is right.');
        } catch {
          setNote('We could not work out your address. Enter it below instead.');
        }
        setManual(true);
        setBusy(false);
      },
      () => {
        setNote('Location permission was not given. You can enter it below instead.');
        setManual(true);
        setBusy(false);
      },
      { timeout: 10000 }
    );
  }

  function save() {
    setAnswers({ ...answers, location: form });
    onDone();
  }

  return (
    <div>
      {!manual && (
        <div data-reveal className="flex flex-col items-center py-10 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent-100 text-accent-600 dark:bg-accent-500/15 dark:text-accent-400">
            <MapPin className="h-11 w-11" />
          </div>
        </div>
      )}

      {manual && (
        <div className="space-y-4" data-reveal>
          {note && <p className="rounded-lg bg-primary-50 px-4 py-3 text-sm text-primary-800 dark:bg-gray-900 dark:text-gray-300" role="status">{note}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">City or town
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field mt-1" autoComplete="address-level2" />
            </label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">District
              <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
            </label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">State
              <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field mt-1">
                <option value="">Select state</option>
                {form.state && !STATES.includes(form.state) && <option value={form.state}>{form.state}</option>}
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Pincode
              <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" className="input-field mt-1" autoComplete="postal-code" />
            </label>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-3">
        {manual ? (
          <button type="button" onClick={save} disabled={!form.city.trim() || !form.state} className="btn-primary h-12 w-full text-base">
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <>
            <button type="button" onClick={detect} disabled={busy} className="btn-primary h-12 w-full text-base">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Allow location
            </button>
            <button type="button" onClick={() => setManual(true)} className="btn-secondary h-12 w-full text-base">Enter it myself</button>
          </>
        )}
        <button type="button" onClick={onDone} className="block w-full py-2 text-center text-sm font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white">
          Skip for now
        </button>
      </div>
    </div>
  );
}

function IntroStep({ name, role, answers, setAnswers }: { name: string; role: string; answers: Answers; setAnswers: (a: Answers) => void }) {
  const first = name.split(' ')[0];
  const intro = answers.intro ?? {
    title: role === 'company' ? `We are ${name}.` : role === 'trainer' ? `Hi, I'm ${first}. I teach practical skills.` : `Hi, I'm ${first}.`,
    about: '',
  };
  const set = (patch: Partial<typeof intro>) => setAnswers({ ...answers, intro: { ...intro, ...patch } });

  return (
    <div className="space-y-4" data-reveal>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Headline
        <input value={intro.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} className="input-field mt-1" />
        <span className="mt-1 block text-right text-xs text-gray-500">{intro.title.length}/100</span>
      </label>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">More about {role === 'company' ? 'your company' : 'yourself'} (optional)
        <textarea value={intro.about} maxLength={500} rows={6} onChange={(e) => set({ about: e.target.value })} className="input-field mt-1 resize-none" />
        <span className="mt-1 block text-right text-xs text-gray-500">{intro.about.length}/500</span>
      </label>
    </div>
  );
}
