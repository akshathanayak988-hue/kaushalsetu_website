// Edge function: a signed-in person deletes their OWN account and everything tied to it.
// verify_jwt is on, and the function also checks the caller's token itself. It never accepts a user id from the request.
// Files in the private `resumes` and `certificates` buckets are removed first, then the auth user. Every table that points at the
// user (profile, candidate profile, applications, saved jobs, enrollments, company and its jobs, ...) deletes by cascade.
// Admin accounts cannot be deleted here, so the site can never be left without an admin by one click.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173').split(',').map((s) => s.trim());
let cors: Record<string, string> = {};
const setCors = (req: Request) => {
  const o = req.headers.get('Origin') ?? '';
  cors = { 'Access-Control-Allow-Origin': allowed.includes(o) ? o : allowed[0], 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  setCors(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, message: 'Use POST.' }, 405);

  const auth = req.headers.get('Authorization');
  if (!auth) return json({ ok: false, message: 'Sign in required.' }, 401);
  const url = Deno.env.get('SUPABASE_URL')!;
  const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ ok: false, message: 'Sign in required.' }, 401);
  const uid = u.user.id;

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== 'DELETE') return json({ ok: false, message: 'Type DELETE to confirm.' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: p } = await admin.from('profiles').select('role').eq('id', uid).maybeSingle();
  if (p?.role === 'admin') return json({ ok: false, message: 'Admin accounts cannot be deleted here. Ask another admin to change your role first.' }, 403);

  // 1. Private files (resume, certificates) live under <user id>/...
  for (const bucket of ['resumes', 'certificates']) {
    for (;;) {
      const { data: files, error } = await admin.storage.from(bucket).list(uid, { limit: 100 });
      if (error) return json({ ok: false, message: `Could not list your ${bucket}: ${error.message}` }, 500);
      if (!files || files.length === 0) break;
      const { error: rmErr } = await admin.storage.from(bucket).remove(files.map((f) => `${uid}/${f.name}`));
      if (rmErr) return json({ ok: false, message: `Could not remove your ${bucket}: ${rmErr.message}` }, 500);
      if (files.length < 100) break;
    }
  }
  // 2. Usage counter, then the account itself (cascades to every table that points at it).
  await admin.from('ai_usage').delete().eq('user_id', uid);
  const { error: delErr } = await admin.auth.admin.deleteUser(uid);
  if (delErr) return json({ ok: false, message: `Could not delete the account: ${delErr.message}` }, 500);
  return json({ ok: true });
});
