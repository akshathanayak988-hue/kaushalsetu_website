import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Mail, Lock, User, Phone, Eye, EyeOff, Building2, Wrench, ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import AuthShell from '@/components/AuthShell';
import GoogleButton, { OrDivider, GOOGLE_ON } from '@/components/GoogleButton';
import type { UserRole } from '@/lib/types';
import type { LucideIcon } from 'lucide-react';

const roles: { value: UserRole; label: string; desc: string; icon: LucideIcon }[] = [
  { value: 'candidate', label: 'Candidate', desc: 'Looking for jobs and training', icon: User },
  { value: 'company', label: 'Company', desc: 'Hire skilled candidates', icon: Building2 },
  { value: 'trainer', label: 'Trainer', desc: 'Offer skill training courses', icon: Wrench },
];

export default function Register() {
  const { signUp, resendConfirmation, session, profile } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', confirmPassword: '',
  });
  const [role, setRole] = useState<UserRole>('candidate');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      showToast('Passwords do not match', 'error');
      return;
    }
    if (form.password.length < 8) {
      showToast('Password must be at least 8 characters', 'error');
      return;
    }
    setLoading(true);
    const { error, needsConfirmation } = await signUp(form.email, form.password, form.name, form.phone, role);
    if (error) {
      showToast(error, 'error');
    } else if (needsConfirmation) {
      // Email confirmation is on: the user must click the emailed link before signing in.
      setSentTo(form.email.trim());
    } else {
      // Signed in straight away: the auth listener routes to onboarding.
      showToast('Account created! Setting things up...', 'success');
    }
    setLoading(false);
  }

  async function handleResend() {
    if (!sentTo) return;
    const { error } = await resendConfirmation(sentTo);
    showToast(error ?? 'Confirmation email sent again.', error ? 'error' : 'success');
  }

  // Already signed in (including right after signup when confirmation is off): go to the app.
  if (session && profile) return <Navigate to="/" replace />;

  if (sentTo) {
    return (
      <AuthShell>
        <h1 className="font-display text-4xl font-semibold text-gray-900 dark:text-white">Check your email</h1>
        <p className="mt-3 text-gray-600 dark:text-gray-400">
          We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your account, then sign in.
        </p>
        <div className="mt-8 space-y-4">
          <Link to="/login" className="btn-primary flex h-12 w-full items-center justify-center text-base">Go to sign in</Link>
          <button type="button" onClick={handleResend} className="w-full text-center text-sm font-semibold text-primary-700 underline-offset-4 hover:underline">
            Did not get it? Resend email
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="w-full">
        <h1 className="font-display text-4xl font-semibold text-gray-900 dark:text-white">Create your account</h1>
        <p className="mt-2 mb-8 text-gray-600 dark:text-gray-400">Takes a minute. We will ask a few questions next so we can tailor what you see.</p>

        <GoogleButton label="Sign up with Google" />
        {GOOGLE_ON && <p className="mt-2 text-center text-xs text-gray-500">By signing up with Google you agree to the <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>}
        <OrDivider />

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Role Selection */}
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">I am a...</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {roles.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={`relative rounded-xl border-2 p-3 text-center transition-all ${
                    role === r.value
                      ? 'border-primary-800 bg-primary-50 dark:border-accent-500 dark:bg-accent-500/10'
                      : 'border-gray-200 hover:border-gray-300 dark:border-gray-600'
                  }`}
                >
                  {role === r.value && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-primary-600" />}
                  <r.icon className={`mx-auto h-6 w-6 ${role === r.value ? 'text-primary-600' : 'text-gray-400'}`} />
                  <p className={`mt-1.5 text-xs font-semibold ${role === r.value ? 'text-primary-700 dark:text-primary-300' : 'text-gray-600 dark:text-gray-400'}`}>{r.label}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{r.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Full Name</label>
            <div className="relative mt-1">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="John Doe" className="input-field pl-10" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" className="input-field pl-10" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Phone</label>
              <div className="relative mt-1">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" className="input-field pl-10" />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Password</label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type={showPassword ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" className="input-field pl-10 pr-10" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Confirm Password</label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type={showPassword ? 'text' : 'password'} required autoComplete="new-password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} placeholder="••••••••" className="input-field pl-10" />
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
            <input type="checkbox" required className="mt-1 h-4 w-4" />
            <span>I agree to the <Link to="/terms" target="_blank" className="font-medium text-primary-600 underline">Terms of Use</Link> and have read the <Link to="/privacy" target="_blank" className="font-medium text-primary-600 underline">Privacy Policy</Link>.</span>
          </label>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Creating account...' : 'Create Account'} <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-center text-sm text-gray-500">
            Already have an account? <Link to="/login" className="font-medium text-primary-600 hover:underline">Sign in</Link>
          </p>
        </form>
      </div>
    </AuthShell>
  );
}
