import { supabase } from '@/lib/supabase';

let sent = 0;
/** Sends a short error record to our own `client_errors` table (max 5 per page load). No personal data. */
export function reportError(message: string, stack?: string) {
  if (sent >= 5) return;
  sent++;
  supabase.from('client_errors').insert({ message: message.slice(0, 500), stack: (stack ?? '').slice(0, 2000), url: location.pathname, user_agent: navigator.userAgent.slice(0, 200) })
    .then(() => undefined, () => undefined);
}

export function installGlobalErrorReporting() {
  window.addEventListener('error', (e) => reportError(e.message, e.error?.stack));
  window.addEventListener('unhandledrejection', (e) => reportError(`Unhandled promise: ${String(e.reason?.message ?? e.reason)}`, e.reason?.stack));
}
