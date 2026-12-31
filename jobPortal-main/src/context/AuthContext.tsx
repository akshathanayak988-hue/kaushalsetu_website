import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile, UserRole } from '@/lib/types';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string, phone: string, role: UserRole) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null; unconfirmed?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  resendConfirmation: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Remembers that the visitor just chose to sign in, so the intro plays once (also after the Google redirect). */
function markReveal() {
  try { sessionStorage.setItem('ks_reveal', String(Date.now())); } catch { /* storage blocked */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        setLoading(true);
        (async () => {
          await loadProfile(session.user.id);
        })();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Profile load error:', error.message);
    }

    // Self-heal: the account exists but its profile row is missing (e.g. the signup trigger
    // was not installed yet). Create it from the account's own details so sign-in never dead-ends.
    if (!data && !error) {
      const { data: userData } = await supabase.auth.getUser();
      const u = userData.user;
      if (u && u.id === userId && u.email) {
        const meta = (u.user_metadata ?? {}) as Record<string, string | undefined>;
        const { data: created, error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: u.id,
            email: u.email,
            name: meta.name || meta.full_name || u.email.split('@')[0],
            phone: meta.phone ?? null,
            role: 'candidate',
          })
          .select('*')
          .maybeSingle();
        if (insertError) console.error('Profile create error:', insertError.message);
        setProfile((created as Profile | null) ?? null);
        setLoading(false);
        return;
      }
    }

    setProfile(data as Profile | null);
    setLoading(false);
  }

  async function signUp(email: string, password: string, name: string, phone: string, role: UserRole) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name, phone, role },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) return { error: error.message };
    if (!data.user) return { error: 'Sign up failed. Please try again.' };
    // Supabase hides duplicate emails by returning a user with no identities.
    if (data.user.identities && data.user.identities.length === 0) {
      return { error: 'An account with this email already exists. Please sign in instead.' };
    }
    // No session means the project requires email confirmation before the first sign-in.
    return { error: null, needsConfirmation: !data.session };
  }

  async function signIn(email: string, password: string) {
    markReveal();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('not confirmed')) {
        return { error: 'Your email is not confirmed yet. Open the confirmation link we emailed you, or resend it below.', unconfirmed: true };
      }
      if (msg.includes('invalid login')) {
        return { error: 'Wrong email or password. If you signed up with Google, use "Continue with Google".' };
      }
      return { error: error.message };
    }
    return { error: null };
  }

  async function signInWithGoogle() {
    markReveal();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        // Always show Google's account chooser so the user can pick any account signed in on this device.
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) return { error: error.message };
    return { error: null };
  }

  async function resendConfirmation(email: string) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { error: error.message };
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }

  async function refreshProfile() {
    if (session) {
      await loadProfile(session.user.id);
    }
  }

  return (
    <AuthContext.Provider value={{ session, profile, loading, signUp, signIn, signInWithGoogle, resendConfirmation, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
