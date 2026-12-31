import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight, Loader2, MailCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/context/LanguageContext';
import AuthShell from '@/components/AuthShell';

export default function ForgotPassword() {
  const { tx } = useLang();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    // Same answer whether or not the email has an account, so nobody can use this form to find out who is registered.
    // Only real failures (rate limit, network) are shown.
    if (error && !/not found|no user/i.test(error.message)) return setErr(error.message);
    setSent(true);
  }

  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-semibold text-gray-900 dark:text-white">{tx('Forgot your password?')}</h1>
      {sent ? (
        <div className="mt-6 rounded-xl border border-success-200 bg-success-50 p-4 text-sm text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200" role="status">
          <MailCheck className="mb-2 h-6 w-6" />
          {tx('If an account exists for that email, we have sent a link to choose a new password. Check your inbox and spam folder. The link works for a short time only.')}
        </div>
      ) : (
        <>
          <p className="mt-2 text-gray-600 dark:text-gray-400">{tx('Enter your email. We will send you a link to choose a new password.')}</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="fp-email" className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx('Email')}</label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input id="fp-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input-field h-12 pl-11" />
              </div>
            </div>
            {err && <p className="text-sm text-error-600" role="alert">{err}</p>}
            <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-base">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{tx('Send reset link')} <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
        <Link to="/login" className="font-semibold text-primary-700 underline-offset-4 hover:underline">{tx('Back to sign in')}</Link>
      </p>
    </AuthShell>
  );
}
