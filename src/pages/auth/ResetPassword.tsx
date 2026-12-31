import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import AuthShell from '@/components/AuthShell';

/** The email link signs the person in for a moment (Supabase "recovery" session). Without that session this page offers nothing. */
export default function ResetPassword() {
  const { tx } = useLang();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [state, setState] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') setState('ready'); });
    // The recovery event fires while the page loads. If it already happened (or the person is signed in), a session exists.
    const timer = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => setState((s) => (s === 'checking' ? (data.session ? 'ready' : 'invalid') : s)));
    }, 1500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(timer); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (pw.length < 8) return setErr(tx('Use at least 8 characters.'));
    if (pw !== pw2) return setErr(tx('The two passwords do not match.'));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(error.message);
    showToast(tx('Password updated.'), 'success');
    navigate('/', { replace: true });
  }

  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-semibold text-gray-900 dark:text-white">{tx('Choose a new password')}</h1>
      {state === 'checking' && <p className="mt-6 flex items-center gap-2 text-gray-600"><Loader2 className="h-4 w-4 animate-spin" /> {tx('Checking your link…')}</p>}
      {state === 'invalid' && (
        <div className="mt-6 space-y-3 text-sm text-gray-700 dark:text-gray-300" role="alert">
          <p>{tx('This link is not valid any more. Links work once and for a short time only.')}</p>
          <Link to="/forgot-password" className="btn-primary inline-flex">{tx('Get a new link')}</Link>
        </div>
      )}
      {state === 'ready' && (
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input type="password" required autoComplete="new-password" aria-label={tx('New password')} placeholder={tx('New password (8+ characters)')} value={pw} onChange={(e) => setPw(e.target.value)} className="input-field h-12 pl-11" />
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input type="password" required autoComplete="new-password" aria-label={tx('Repeat new password')} placeholder={tx('Repeat new password')} value={pw2} onChange={(e) => setPw2(e.target.value)} className="input-field h-12 pl-11" />
          </div>
          {err && <p className="text-sm text-error-600" role="alert">{err}</p>}
          <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-base">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tx('Save new password')}</button>
        </form>
      )}
    </AuthShell>
  );
}
