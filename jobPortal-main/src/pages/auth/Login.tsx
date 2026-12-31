import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLang } from '@/context/LanguageContext';
import AuthShell from '@/components/AuthShell';
import GoogleButton, { OrDivider } from '@/components/GoogleButton';
import type { Row } from '@/lib/types';

export default function Login() {
  const { signIn, resendConfirmation, session, profile, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const { tx } = useLang();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  // Once the session and profile exist, route by role. First-timers go to onboarding.
  if (session && profile) {
    if (profile.onboarding_completed === false && profile.role !== 'admin') return <Navigate to="/onboarding" replace />;
    const from = (location.state as Row)?.from?.pathname as string | undefined;
    if (from && from !== '/login' && from !== '/') return <Navigate to={from} replace />;
    return <Navigate to={`/${profile.role}/dashboard`} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setUnconfirmed(false);
    const { error, unconfirmed: needsConfirm } = await signIn(email, password);
    if (error) {
      showToast(error, 'error');
      setUnconfirmed(!!needsConfirm);
      setSubmitting(false);
    } else {
      showToast('Welcome back', 'success');
    }
  }

  async function handleResend() {
    const { error } = await resendConfirmation(email);
    showToast(error ?? 'Confirmation email sent. Check your inbox (and spam).', error ? 'error' : 'success');
  }

  const busy = submitting || (authLoading && !!session);

  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-semibold text-gray-900 dark:text-white">{tx('Welcome back')}</h1>
      <p className="mt-2 text-gray-600 dark:text-gray-400">{tx('Sign in to pick up where you left off.')}</p>

      <div className="mt-8">
        <GoogleButton />
        <OrDivider />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx('Email')}</label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input-field h-12 pl-11" />
          </div>
        </div>
        <div>
          <label htmlFor="password" className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx('Password')}</label>
          <div className="relative mt-1.5">
            <Lock className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className="input-field h-12 pl-11 pr-11" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <div className="-mt-2 text-right"><Link to="/forgot-password" className="text-sm font-medium text-primary-700 underline-offset-4 hover:underline">{tx('Forgot password?')}</Link></div>
        <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-base">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{tx('Sign in')} <ArrowRight className="h-4 w-4" /></>}
        </button>
        {unconfirmed && (
          <button type="button" onClick={handleResend} className="w-full text-center text-sm font-semibold text-primary-700 underline-offset-4 hover:underline">
            {tx('Resend confirmation email')}
          </button>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
        {tx('New here?')} <Link to="/register" className="font-semibold text-primary-700 underline-offset-4 hover:underline">{tx('Create an account')}</Link>
      </p>
    </AuthShell>
  );
}
