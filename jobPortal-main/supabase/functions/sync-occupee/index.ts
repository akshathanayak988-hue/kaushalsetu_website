// Edge function: keeps a stored copy of Occupee jobs in our `jobs` table (source = 'occupee').
// It does NOT talk to Occupee itself. It calls our existing `occupee-jobs` function and stores what that returns, so the
// town filter and the non-tech filter stay in one place. Apply links are Occupee's own links. Nothing is invented.
//
// Who may call it: anyone (the website calls it when the stored jobs are older than 30 minutes). It accepts no input, only does the
// same fixed job, and at most one run happens per 30 minutes. A signed-in admin can force a run (the button on /admin/jobs).
// Secrets: none to add. SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { occupeeRow, OCCUPEE_SOURCE } from '../_shared/occupee_map.ts';

const COOLDOWN_MS = 30 * 60 * 1000;
const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173').split(',').map((s) => s.trim());
let cors: Record<string, string> = {};
const setCors = (req: Request) => {
  const o = req.headers.get('Origin') ?? '';
  cors = { 'Access-Control-Allow-Origin': allowed.includes(o) ? o : allowed[0], 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  setCors(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, serviceKey);

  // Is the caller a signed-in admin? Only then may the cooldown be skipped.
  let force = false;
  const auth = req.headers.get('Authorization');
  if (auth) {
    const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (u?.user) { const { data: p } = await admin.from('profiles').select('role').eq('id', u.user.id).maybeSingle(); force = p?.role === 'admin'; }
  }

  const { data: src } = await admin.from('job_sources').select('enabled').eq('key', OCCUPEE_SOURCE).maybeSingle();
  if (!src) return json({ ok: false, message: 'The occupee source row is missing.' }, 500);
  if (!src.enabled) return json({ ok: true, skipped: true, reason: 'disabled' });

  // Claim the run in ONE atomic update, so two visitors at the same moment cannot both start a sync.
  const startedAt = new Date().toISOString();
  let claim = admin.from('job_sources').update({ last_sync_at: startedAt, last_sync_status: 'running', last_sync_message: null }).eq('key', OCCUPEE_SOURCE);
  if (!force) claim = claim.or(`last_sync_at.is.null,last_sync_at.lt.${new Date(Date.now() - COOLDOWN_MS).toISOString()}`);
  const { data: claimed } = await claim.select('key');
  if (!claimed || claimed.length === 0) return json({ ok: true, skipped: true, reason: 'recent' });

  const record = (status: string, message: string, count: number | null) =>
    admin.from('job_sources').update({ last_sync_at: new Date().toISOString(), last_sync_status: status, last_sync_message: message.slice(0, 300), last_sync_count: count }).eq('key', OCCUPEE_SOURCE);

  // 1. Ask our existing occupee-jobs function (server to server). That function checks a JWT at the gateway, so try the caller's own
  //    token first (what the browser sends), then the project anon key, then the service key. Stop at the first non-401 answer.
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const tokens = [...new Set([auth?.replace(/^Bearer\s+/i, ''), anon, serviceKey].filter((x): x is string => !!x))];
  let feed: { success?: boolean; jobs?: unknown; errors?: unknown } | null = null;
  let lastStatus = 0;
  try {
    for (const token of tokens) {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25_000);
      const r = await fetch(`${url}/functions/v1/occupee-jobs`, { headers: { Authorization: `Bearer ${token}`, apikey: anon }, signal: ctl.signal });
      clearTimeout(t);
      lastStatus = r.status;
      if (r.status === 401) continue;
      if (!r.ok) break;
      feed = await r.json();
      break;
    }
  } catch (e) {
    const m = e instanceof Error && e.name === 'AbortError' ? 'occupee-jobs took too long' : 'Could not reach occupee-jobs';
    await record('failed', m, null); return json({ ok: false, message: m }, 502);
  }
  if (!feed) { const m = `occupee-jobs answered HTTP ${lastStatus}`; await record('failed', m, null); return json({ ok: false, message: m }, 502); }
  if (feed.success === false || !Array.isArray(feed.jobs)) { await record('failed', 'occupee-jobs returned no job list', null); return json({ ok: false, message: 'occupee-jobs returned no job list' }, 502); }
  const feedErrors = Array.isArray(feed.errors) ? feed.errors.length : 0;

  // 2. Map to our rows (same code the website uses). Jobs outside our towns are skipped.
  const rows = new Map<string, NonNullable<ReturnType<typeof occupeeRow>>>();
  let skipped = 0;
  for (const raw of feed.jobs as Record<string, unknown>[]) {
    const row = raw && typeof raw === 'object' ? occupeeRow(raw, startedAt) : null;
    if (row) rows.set(row.external_id, row); else skipped++;
  }

  // 3. Store: insert new, update known (the unique index is partial, so a plain upsert cannot be used).
  const ids = [...rows.keys()];
  const { data: existing } = ids.length ? await admin.from('jobs').select('id, external_id').eq('source', OCCUPEE_SOURCE).in('external_id', ids) : { data: [] };
  const known = new Map((existing ?? []).map((e: { id: string; external_id: string }) => [e.external_id, e.id]));
  const errors: string[] = [];
  let inserted = 0, updated = 0;
  const fresh = [...rows.values()].filter((r) => !known.has(r.external_id));
  if (fresh.length) { const { error } = await admin.from('jobs').insert(fresh); if (error) errors.push(`insert: ${error.message}`); else inserted = fresh.length; }
  for (const r of rows.values()) {
    const id = known.get(r.external_id); if (!id) continue;
    const { error } = await admin.from('jobs').update(r).eq('id', id);
    if (error) errors.push(`update: ${error.message}`); else updated++;
  }

  // 4. Close stored jobs Occupee no longer lists. Only after a fully clean run that returned jobs, so a temporary empty or partial
  //    answer can never wipe the list.
  let closed = 0;
  if (errors.length === 0 && feedErrors === 0 && rows.size > 0) {
    const { data } = await admin.from('jobs').update({ status: 'closed' }).eq('source', OCCUPEE_SOURCE).eq('status', 'open').lt('last_verified_at', startedAt).select('id');
    closed = data?.length ?? 0;
  }

  const problems = [...errors, ...(feedErrors ? [`${feedErrors} town(s) could not be checked`] : [])];
  await record(problems.length ? 'partial' : 'ok', `${inserted} new, ${updated} updated, ${closed} closed, ${skipped} outside our towns skipped${problems.length ? `; ${problems.join('; ')}` : ''}`, inserted + updated);
  return json({ ok: true, inserted, updated, closed, skippedOutsideArea: skipped, problems });
});
