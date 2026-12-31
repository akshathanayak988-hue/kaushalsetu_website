import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleContact, type Deps } from './handler.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405);

  const apiKey = Deno.env.get('RESEND_API_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const to = Deno.env.get('CONTACT_TO_EMAIL') || 'akshathanayak988@gmail.com';
  if (!apiKey) return json({ ok: false, error: 'Email is not set up yet. Please try again later.' }, 503);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { persistSession: false } });

  const deps: Deps = {
    async hash(ip) {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${serviceKey}:${ip}`));
      return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
    },
    async save(m, ipHash) {
      const { data, error } = await db.rpc('contact_submit', {
        p_name: m.name, p_email: m.email, p_subject: m.subject, p_category: m.category, p_message: m.message, p_ip_hash: ipHash,
      });
      if (error) throw error;
      return data;
    },
    async send(mail) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': mail.key },
        body: JSON.stringify({ from: 'KaushalSetu <onboarding@resend.dev>', to: [to], reply_to: mail.replyTo, subject: mail.subject, text: mail.text }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.id) throw new Error(`Resend ${res.status}: ${body.message ?? 'no id'}`);
      return body.id as string;
    },
    async mark(id, status, providerId) {
      const { error } = await db.from('contact_messages').update({ email_status: status, email_id: providerId }).eq('id', id);
      if (error) throw error;
    },
  };

  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  try {
    const raw = await req.json().catch(() => null);
    const reply = await handleContact(raw, ip, deps);
    return json(reply.body, reply.status);
  } catch (e) {
    console.error('contact failed', e);
    return json({ ok: false, error: 'Your message could not be sent. Please try again later.' }, 500);
  }
});
