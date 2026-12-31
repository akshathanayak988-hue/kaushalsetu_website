import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';

interface Session { user_agent: string | null; signed_in: string; last_active: string; is_current: boolean }

const device = (ua: string | null) => {
  const os = ua?.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/)?.[0] ?? 'Unknown device';
  const browser = ua?.match(/Edg|OPR|Firefox|Chrome|Safari/)?.[0]?.replace('Edg', 'Edge').replace('OPR', 'Opera') ?? '';
  return `${os} ${browser}`.trim();
};

export default function DeviceList() {
  const { showToast } = useToast();
  const [list, setList] = useState<Session[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_sessions');
    setFailed(!!error); setList((data as Session[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function signOutOthers() {
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    if (error) return showToast(error.message, 'error');
    showToast('Other devices have been logged out.', 'success');
    load();
  }

  return (
    <section className="card">
      <h2 className="mb-2 font-semibold">Logged-in devices</h2>
      {failed && <p className="text-sm text-gray-500">Could not load your devices.</p>}
      <ul className="mb-3 space-y-2">{list?.map((s, i) => (
        <li key={i} className="text-sm">{device(s.user_agent)} {s.is_current && <span className="badge bg-success-50 text-success-700">This device</span>}
          <span className="block text-gray-500">Last active {new Date(s.last_active).toLocaleString()}</span></li>
      ))}</ul>
      <button className="btn-secondary" onClick={signOutOthers} disabled={!list || list.length < 2}>Log out other devices</button>
    </section>
  );
}
