import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';

/** Field for the 6-digit code from an authenticator app. */
function CodeForm({ factorId, onDone }: { factorId: string; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  return (
    <form className="space-y-2" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
      if (error) return setError(error.message);
      onDone();
    }}>
      <input className="input-field" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} aria-label="6-digit code" placeholder="6-digit code" />
      {error && <p className="text-sm text-error-700">{error}</p>}
      <button className="btn-primary">Verify</button>
    </form>
  );
}

/** Admin pages ask for the code when two-step login is set up. The database enforces the same rule. */
export function AdminMfaGate({ children }: { children: ReactNode }) {
  const [need, setNeed] = useState<string | null | undefined>(undefined);
  const check = useCallback(async () => {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.nextLevel !== 'aal2' || data.currentLevel === 'aal2') return setNeed(null);
    const { data: f } = await supabase.auth.mfa.listFactors();
    setNeed(f?.totp[0]?.id ?? null);
  }, []);
  useEffect(() => { check(); }, [check]);
  if (need === undefined) return null;
  if (need === null) return <>{children}</>;
  return <div className="card mx-auto my-12 max-w-sm space-y-3"><h1 className="font-semibold">Enter your admin code</h1><CodeForm factorId={need} onDone={check} /></div>;
}

export function AdminMfaSetup() {
  const [on, setOn] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState('');
  const check = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setOn(!!data?.totp.length); setSetup(null);
  }, []);
  useEffect(() => { check(); }, [check]);

  async function start() {
    setError('');
    // Remove a half-finished earlier attempt, otherwise enrolling again fails.
    const { data: f } = await supabase.auth.mfa.listFactors();
    for (const x of f?.all ?? []) if (x.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
    if (error) return setError(error.message);
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Two-step login</h2>
      {on && <p className="text-sm text-success-700">On. Admin pages ask for your authenticator code.</p>}
      {on === false && !setup && <><p className="text-sm text-gray-500">Protect this admin account with a code from an authenticator app.</p><button className="btn-primary" onClick={start}>Set up</button></>}
      {setup && <>
        <p className="text-sm">Scan this in your authenticator app, or type the key. Keep the key somewhere safe.</p>
        <img src={setup.qr} alt="QR code for the authenticator app" className="h-44 w-44 bg-white p-2" />
        <code className="block break-all text-xs">{setup.secret}</code>
        <CodeForm factorId={setup.id} onDone={check} />
      </>}
      {error && <p className="text-sm text-error-700">{error}</p>}
    </section>
  );
}
