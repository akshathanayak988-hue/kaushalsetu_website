import { describe, it, expect } from 'vitest';
import { safeUrl, filterTerm } from '../safe';
describe('safeUrl', () => {
  it('allows http(s)', () => { expect(safeUrl('https://a.com/x')).toBe('https://a.com/x'); expect(safeUrl('http://a.com')).toBe('http://a.com/'); });
  it('blocks script urls', () => { expect(safeUrl('javascript:alert(1)')).toBeNull(); expect(safeUrl('data:text/html,<script>')).toBeNull(); expect(safeUrl('//evil.com')).toBeNull(); });
  it('handles empty', () => { expect(safeUrl(null)).toBeNull(); expect(safeUrl('')).toBeNull(); });
});
describe('filterTerm', () => {
  it('strips filter-injection characters', () => { expect(filterTerm('a,email.eq.x)')).not.toMatch(/[,()]/); });
  it('limits length', () => expect(filterTerm('x'.repeat(200)).length).toBe(60));
});

import { cleanExternalUrl, sourceHost } from '../safe';
describe('cleanExternalUrl', () => {
  it('accepts https and removes tracking parameters and fragment', () => {
    const r = cleanExternalUrl('https://arojobs.com/jobs/shop-helper-female-moodbidri-karnataka?utm_source=chatgpt.com#x');
    expect(r).toEqual({ ok: true, url: 'https://arojobs.com/jobs/shop-helper-female-moodbidri-karnataka', host: 'arojobs.com' });
  });
  it('keeps a real query parameter', () => {
    const r = cleanExternalUrl('https://in.indeed.com/viewjob?jk=59b309dcaa715764&utm_source=chatgpt.com');
    expect(r.ok && r.url).toBe('https://in.indeed.com/viewjob?jk=59b309dcaa715764');
  });
  it.each(['javascript:alert(1)', 'data:text/html,hi', 'http://example.com/a', 'https://user:pw@example.com/', 'https://localhost/a', 'https://127.0.0.1/a', 'https://192.168.1.5/x', 'ftp://example.com', 'not a url', '', 'https://example'])('rejects %s', (u) => {
    expect(cleanExternalUrl(u).ok).toBe(false);
  });
  it('sourceHost reads the website name', () => {
    expect(sourceHost({ source_url: 'https://www.deca.in/jobs/', apply_url: null })).toBe('deca.in');
    expect(sourceHost({ source_url: null, apply_url: 'javascript:alert(1)' })).toBeNull();
  });
});
