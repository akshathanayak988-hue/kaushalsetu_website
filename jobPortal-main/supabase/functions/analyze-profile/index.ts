// Edge function: AI profile analysis. Runs with the CALLER's JWT, so row level security applies.
// Secrets (set in Supabase > Edge Functions > Secrets, never in frontend code):
//   AI_DAILY_PER_USER / AI_DAILY_TOTAL   optional daily caps (default 10 per person, 300 for the site)
//   AI_API_KEY   provider key (required; without it the function answers {configured:false} and the app uses its rule-based analysis)
//   AI_PROVIDER  "anthropic" (default) | "openai"   (openai = any OpenAI-compatible chat API)
//   AI_MODEL     model id (default for anthropic: claude-haiku-5-5; required for openai)
//   AI_BASE_URL  optional, openai-compatible only (default https://api.openai.com/v1)
// It never fakes an AI result. Name, phone and email are not sent from the profile. A resume PDF is read ONLY when the person asks
// for it in that request (includeResume), and only with the anthropic provider, which accepts PDF files directly.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { JOB_CATEGORIES, ALL_SKILLS } from '../_shared/taxonomy.ts';

// CORS: only your own site(s). Set ALLOWED_ORIGINS="https://yoursite.com,http://localhost:5173" (default: localhost only).
const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173').split(',').map((s) => s.trim());
let cors: Record<string, string> = {};
const setCors = (req: Request) => {
  const o = req.headers.get('Origin') ?? '';
  cors = { 'Access-Control-Allow-Origin': allowed.includes(o) ? o : allowed[0], 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const LANG_NAME: Record<string, string> = { en: 'English', hi: 'Hindi', kn: 'Kannada' };
const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const systemPrompt = (lang: string, withResume: boolean, withMarket: boolean) => `You are a career counsellor for job seekers in Moodbidri and Dakshina Kannada, Karnataka, India.
Analyse ONLY the profile JSON you are given${withResume ? ' and the attached resume PDF' : ''}. Do not invent facts about the person, employers, salaries, courses or jobs.
${withMarket ? 'The profile includes "marketDemand": skills counted from real open job listings near the person. When you talk about what local employers ask for, use only these counts.\n' : ''}${withResume ? 'Use the resume only to understand the skills, experience and education written in it. Never repeat the person\'s name, phone number, email or address.\n' : ''}Write every text value in ${LANG_NAME[lang] ?? 'English'}, in simple words (reading level of a 10th-grade student). Keep the JSON keys, the category ids and the skill names in English.
Reply with ONE JSON object and nothing else:
{"summary": string (max 70 words),
 "strengths": [{"title": string, "detail": string}] (2-5),
 "improvements": [{"title": string, "detail": string}] (2-5),
 "suitableCategories": [{"id": one of ${JOB_CATEGORIES.map((c) => c.id).join('|')}, "reason": string}] (2-4),
 "skillsToLearn": [{"skill": string, "reason": string}] (3-6; prefer names from: ${ALL_SKILLS.join(', ')}),
 "roadmap": [{"phase": "Next 30 days"|"1 to 3 months"|"3 to 6 months", "title": string, "actions": [string], "skills": [string]}] (3 items)${withResume ? ',\n "resume": {"skillsFound": [string] (skills actually written in the resume, English names, prefer names from the list above), "tips": [string] (2-4 concrete ways to improve the resume itself)}' : ''}}`;

function extractJson(text: string): unknown {
  const start = text.indexOf('{'); const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

function toBase64(buf: Uint8Array): string {
  let s = ''; const step = 0x8000;
  for (let i = 0; i < buf.length; i += step) s += String.fromCharCode(...buf.subarray(i, i + step));
  return btoa(s);
}

async function callModel(profile: unknown, lang: string, resumeB64: string | null, withMarket: boolean): Promise<string> {
  const provider = (Deno.env.get('AI_PROVIDER') ?? 'anthropic').toLowerCase();
  const key = Deno.env.get('AI_API_KEY')!;
  const model = Deno.env.get('AI_MODEL') ?? (provider === 'anthropic' ? 'claude-haiku-5-5' : '');
  if (!model) throw new Error('AI_MODEL is not set');
  const user = `Profile:\n${JSON.stringify(profile)}`;
  const system = systemPrompt(lang, !!resumeB64, withMarket);
  if (provider === 'anthropic') {
    const content = resumeB64
      ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: resumeB64 } }, { type: 'text', text: user }]
      : user;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 2600, system, messages: [{ role: 'user', content }] }),
    });
    if (!r.ok) throw new Error(`Provider returned ${r.status}`);
    const j = await r.json();
    return (j.content ?? []).map((c: { text?: string }) => c.text ?? '').join('');
  }
  const base = (Deno.env.get('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error(`Provider returned ${r.status}`);
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? '';
}

Deno.serve(async (req) => {
  setCors(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!Deno.env.get('AI_API_KEY')) return json({ configured: false, reason: 'AI_API_KEY is not set for this project.' });

  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'Sign in required' }, 401);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: 'Sign in required' }, 401);
  const uid = u.user.id;

  // Rate limit: one AI analysis per user per 60 seconds (protects your AI bill).
  const { data: last } = await sb.from('profile_analyses').select('generated_at, engine').eq('user_id', uid).maybeSingle();
  if (last?.engine === 'ai' && Date.now() - new Date(last.generated_at).getTime() < 60_000) return json({ configured: true, error: 'Please wait a minute before refreshing the analysis again.' }, 429);

  const body = await req.json().catch(() => ({}));
  const lang = typeof body.lang === 'string' && LANG_NAME[body.lang] ? body.lang : 'en';
  // Real job-market counts computed by the app from open listings. Only used as context for this person's own analysis.
  const market = Array.isArray(body.market)
    ? body.market.slice(0, 12).filter((m: unknown) => m && typeof (m as { skill?: unknown }).skill === 'string' && typeof (m as { jobs?: unknown }).jobs === 'number')
      .map((m: { skill: string; jobs: number }) => ({ skill: m.skill.slice(0, 40), jobsAskingForIt: Math.max(0, Math.floor(m.jobs)) }))
    : [];
  const consideredJobs = typeof body.considered === 'number' ? Math.max(0, Math.floor(body.considered)) : 0;

  const [{ data: p }, { data: cp }, { data: certs }] = await Promise.all([
    sb.from('profiles').select('city,district,age').eq('id', uid).maybeSingle(),
    sb.from('candidate_profiles').select('education_level,study_status,field_of_study,qualification,languages,skills,interests,learn_interests,experience_years,desired_career,resume_path').eq('user_id', uid).maybeSingle(),
    sb.from('certifications').select('name,issuer').eq('user_id', uid),
  ]);
  if (!cp) return json({ error: 'Profile not set up yet' }, 400);

  // Resume: only when the person asked for it in THIS request, and only with the provider that reads PDFs directly.
  const provider = (Deno.env.get('AI_PROVIDER') ?? 'anthropic').toLowerCase();
  let resumeB64: string | null = null;
  let resumeNote = '';
  if (body.includeResume === true) {
    if (!cp.resume_path) resumeNote = 'No resume is uploaded in your profile.';
    else if (provider !== 'anthropic') resumeNote = 'Reading resumes needs the anthropic AI provider. This analysis used your profile only.';
    else {
      const { data: file, error: dErr } = await sb.storage.from('resumes').download(cp.resume_path);
      if (dErr || !file) resumeNote = 'Your resume could not be opened.';
      else if (file.size > MAX_RESUME_BYTES) resumeNote = 'Your resume is larger than 5 MB.';
      else resumeB64 = toBase64(new Uint8Array(await file.arrayBuffer()));
    }
  }

  // Personal contact details (name, phone, email) are deliberately NOT sent from the profile.
  const { resume_path: _omit, ...cpRest } = cp;
  const profile = { location: [p?.city, p?.district].filter(Boolean).join(', '), age: p?.age ?? undefined, ...cpRest, certifications: certs ?? [], ...(market.length ? { marketDemand: { openJobsConsidered: consideredJobs, skillsMissingFromProfile: market } } : {}) };

  // Daily cap (per person and for the whole site) so the AI bill cannot run away. Counted in India time.
  // Fails closed: if the counter cannot be reached, no AI call is made.
  const perUser = Math.max(1, Number(Deno.env.get('AI_DAILY_PER_USER') ?? 10));
  const perSite = Math.max(1, Number(Deno.env.get('AI_DAILY_TOTAL') ?? 300));
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: slot, error: slotErr } = await admin.rpc('ai_take_slot', { p_user: uid, p_user_cap: perUser, p_total_cap: perSite });
  if (slotErr) return json({ configured: true, error: 'AI analysis is unavailable right now. Please try again later.' }, 503);
  if (slot === 'user') return json({ configured: true, error: `You have used today's ${perUser} AI analyses. Your normal analysis still works, and AI opens again tomorrow.` }, 429);
  if (slot === 'site') return json({ configured: true, error: 'AI analysis has reached its limit for today. Please try again tomorrow.' }, 429);

  try {
    const parsed = extractJson(await callModel(profile, lang, resumeB64, market.length > 0)) as Record<string, unknown> | null;
    if (!parsed || typeof parsed.summary !== 'string') return json({ configured: true, error: 'The AI reply could not be read.' }, 502);
    if (!resumeB64) delete parsed.resume; // never show resume findings that were not asked for
    const model = Deno.env.get('AI_MODEL') ?? (provider === 'anthropic' ? 'claude-haiku-5-5' : '');
    const { error } = await sb.from('profile_analyses').upsert({ user_id: uid, data: parsed, engine: 'ai', model, profile_hash: String(body.profileHash ?? ''), generated_at: new Date().toISOString() });
    if (error) return json({ configured: true, error: error.message }, 500);
    return json({ configured: true, analysis: parsed, engine: 'ai', model, resumeRead: !!resumeB64, resumeNote });
  } catch (e) {
    return json({ configured: true, error: e instanceof Error ? e.message : 'AI request failed' }, 502);
  }
});
