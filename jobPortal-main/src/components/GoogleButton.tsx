import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

// Google sign-in is hidden unless VITE_GOOGLE_SIGNIN=true is set at build time.
export const GOOGLE_ON = import.meta.env.VITE_GOOGLE_SIGNIN === 'true';

export default function GoogleButton({ label = 'Continue with Google' }: { label?: string }) {
  const { signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    const { error } = await signInWithGoogle();
    // On success the browser leaves for Google, so only an error needs handling here.
    if (error) {
      showToast(error, 'error');
      setBusy(false);
    }
  }

  if (!GOOGLE_ON) return null;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white text-base font-semibold text-gray-800 transition hover:bg-gray-50 disabled:opacity-60 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleLogo />}
      {label}
    </button>
  );
}

export function OrDivider() {
  if (!GOOGLE_ON) return null;
  return (
    <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-gray-400">
      <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
      or
      <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
    </div>
  );
}
