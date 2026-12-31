import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const isSupabaseConfigured =
  !!supabaseUrl && !!supabaseAnonKey && !supabaseUrl.includes('YOUR-PROJECT') && !supabaseAnonKey.includes('YOUR-ANON');

// Fall back to a dummy URL so a missing .env shows a setup message instead of a blank page.
export const supabase = createClient(isSupabaseConfigured ? supabaseUrl : 'http://localhost:54321', isSupabaseConfigured ? supabaseAnonKey : 'missing', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
