import { describe, expect, it, vi } from 'vitest';
import { handleContact, type Deps } from '../../../supabase/functions/contact/handler';

const good = { name: 'Asha', email: 'asha@example.com', subject: 'Hello', category: 'General question', message: 'I need help.', website: '', elapsedMs: 5000 };
const deps = (o: Partial<Deps> = {}): Deps => ({
  hash: async () => 'h',
  save: vi.fn(async () => ({ result: 'ok' as const, id: 1, createdAt: '2026-12-28T10:00:00Z' })),
  send: vi.fn(async () => 'email-id'),
  mark: vi.fn(async () => {}),
  ...o,
});

describe('contact handler', () => {
  it('succeeds only after the provider accepts, with all details in the email', async () => {
    const d = deps();
    expect(await handleContact(good, '1.1.1.1', d)).toEqual({ status: 200, body: { ok: true } });
    const mail = vi.mocked(d.send).mock.calls[0][0];
    for (const part of ['Asha', 'asha@example.com', 'Hello', 'General question', 'I need help.', '28 Dec 2026']) expect(mail.text).toContain(part);
    expect(mail.replyTo).toBe('asha@example.com');
  });
  it('reports failure when the provider rejects', async () => {
    const d = deps({ send: async () => { throw new Error('403'); } });
    const r = await handleContact(good, 'x', d);
    expect([r.status, r.body.ok]).toEqual([502, false]);
    expect(d.mark).toHaveBeenCalledWith(1, 'failed', null);
  });
  it.each([
    { website: 'http://spam' }, { elapsedMs: 100 }, { email: 'bad' }, { subject: '' }, { category: 'x' }, { message: 'hi' },
    { message: 'http://a http://b http://c http://d' },
  ])('rejects %o without saving', async (bad) => {
    const d = deps();
    expect((await handleContact({ ...good, ...bad }, 'x', d)).status).toBe(400);
    expect(d.save).not.toHaveBeenCalled();
  });
  it('does not send when rate limited', async () => {
    const d = deps({ save: async () => ({ result: 'rate' }) });
    expect((await handleContact(good, 'x', d)).status).toBe(429);
    expect(d.send).not.toHaveBeenCalled();
  });
});
