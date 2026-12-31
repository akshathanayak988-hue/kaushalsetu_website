// Contact form logic. No imports, so Deno (the Edge Function) and Vitest can both load it.
export const CATEGORIES = ['General question', 'Complaint: job listing', 'Complaint: employer or company', 'Complaint: account or website', 'Other complaint'] as const;

export interface Message { name: string; email: string; subject: string; category: string; message: string }
export interface Deps {
  /** Saves the message and applies rate limits atomically. */
  save(m: Message, ipHash: string): Promise<{ result: 'ok' | 'rate' | 'duplicate'; id?: number; createdAt?: string }>;
  /** Resolves only when the email provider accepted the message. */
  send(mail: { subject: string; text: string; replyTo: string; key: string }): Promise<string>;
  mark(id: number, status: 'accepted' | 'failed', providerId: string | null): Promise<void>;
  hash(ip: string): Promise<string>;
}
export interface Reply { status: number; body: { ok: boolean; error?: string } }

const fail = (status: number, error: string): Reply => ({ status, body: { ok: false, error } });
const oneLine = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '');

export function validate(raw: Record<string, unknown>): Message | string {
  const name = oneLine(raw.name), email = oneLine(raw.email), subject = oneLine(raw.subject), category = oneLine(raw.category);
  const message = typeof raw.message === 'string' ? raw.message.replace(/\u0000/g, '').trim() : '';
  if (!name || name.length > 100) return 'Enter your name (up to 100 characters).';
  if (email.length > 200 || !/^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(email)) return 'Enter a valid email address.';
  if (subject.length < 3 || subject.length > 150) return 'Subject must be 3 to 150 characters.';
  if (!(CATEGORIES as readonly string[]).includes(category)) return 'Choose a category.';
  if (message.length < 5 || message.length > 2000) return 'Message must be 5 to 2000 characters.';
  if ((message.match(/https?:\/\/|www\./gi) ?? []).length > 3) return 'Please include no more than 3 links.';
  return { name, email, subject, category, message };
}

export async function handleContact(raw: unknown, ip: string, deps: Deps): Promise<Reply> {
  if (!raw || typeof raw !== 'object') return fail(400, 'Invalid request.');
  const r = raw as Record<string, unknown>;
  // Spam traps: a hidden field people never see, and a form filled faster than a person can type.
  if (oneLine(r.website) !== '') return fail(400, 'Your message could not be sent.');
  if (typeof r.elapsedMs !== 'number' || r.elapsedMs < 3000) return fail(400, 'Please wait a few seconds, then press Send again.');
  const m = validate(r);
  if (typeof m === 'string') return fail(400, m);

  const saved = await deps.save(m, await deps.hash(ip));
  if (saved.result === 'rate') return fail(429, 'Too many messages right now. Please try again later.');
  if (saved.result === 'duplicate') return fail(409, 'We already received this message.');
  const id = saved.id!;

  const date = new Date(saved.createdAt!).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  let providerId: string;
  try {
    providerId = await deps.send({
      subject: `[KaushalSetu] ${m.category}: ${m.subject}`,
      text: `Name: ${m.name}\nEmail: ${m.email}\nSubject: ${m.subject}\nCategory: ${m.category}\nSubmitted: ${date} IST\nReference: #${id}\n\n${m.message}`,
      replyTo: m.email,
      key: `contact-${id}`,
    });
  } catch (e) {
    console.error('email send failed', id, e instanceof Error ? e.message : e);
    await deps.mark(id, 'failed', null);
    return fail(502, 'Your message could not be emailed. Please try again later.');
  }
  // The email is already accepted here, so a bookkeeping error must not turn this into a failure.
  try { await deps.mark(id, 'accepted', providerId); } catch (e) { console.error('status update failed', id, e); }
  return { status: 200, body: { ok: true } };
}
