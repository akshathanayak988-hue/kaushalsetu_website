import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Entry { id: number; at: string; actor: string | null; action: string; table_name: string; row_id: string | null; changed: string[] | null }

export default function AuditLog() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  useEffect(() => { supabase.from('audit_log').select('*').order('id', { ascending: false }).limit(30).then(({ data }) => setRows((data as Entry[]) ?? [])); }, []);
  return (
    <section className="card">
      <h2 className="mb-2 font-semibold">Audit log (latest 30)</h2>
      {rows?.length === 0 && <p className="text-sm text-gray-500">No entries yet.</p>}
      <ul className="space-y-2">{rows?.map((r) => (
        <li key={r.id} className="break-all text-sm">{r.action} {r.table_name}{r.changed?.length ? ` (${r.changed.join(', ')})` : ''}
          <span className="block text-xs text-gray-500">{new Date(r.at).toLocaleString()} · by {r.actor?.slice(0, 8) ?? 'system'} · row {r.row_id?.slice(0, 8)}</span></li>
      ))}</ul>
    </section>
  );
}
