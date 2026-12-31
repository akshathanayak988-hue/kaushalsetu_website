/** Only http(s) links are ever rendered. Blocks javascript:, data: and other script-capable URLs (XSS). */
export function safeUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const p = new URL(u.trim());
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : null;
  } catch { return null; }
}

/** Make a user search term safe to put inside a PostgREST .or()/.ilike() filter string (stops filter injection). */
export function filterTerm(s: string): string {
  return s.replace(/[,()%*\\_:."'`;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export type CleanUrl = { ok: true; url: string; host: string } | { ok: false; reason: string };

/**
 * Checks a link an admin pastes for an outside job listing. Only https links to a real public website pass.
 * Tracking parameters (utm_*, fbclid, gclid) and the #fragment are removed so the stored link is the plain original page.
 */
export function cleanExternalUrl(raw: string | null | undefined): CleanUrl {
  const s = (raw ?? '').trim();
  if (!s) return { ok: false, reason: 'The link is empty.' };
  if (s.length > 2000) return { ok: false, reason: 'The link is too long.' };
  let p: URL;
  try { p = new URL(s); } catch { return { ok: false, reason: 'This is not a valid link. Paste the full address starting with https://' }; }
  if (p.protocol !== 'https:') return { ok: false, reason: 'Only https:// links are accepted.' };
  if (p.username || p.password) return { ok: false, reason: 'Links that contain a user name or password are not accepted.' };
  const host = p.hostname.toLowerCase().replace(/\.$/, '');
  const ipv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  if (!host.includes('.') || ipv4 || host.includes(':') || host === 'localhost' || /\.(local|internal|localhost)$/.test(host)) return { ok: false, reason: 'Use a link to a public website, not an IP address or local address.' };
  if (/[^a-z0-9.-]/.test(host)) return { ok: false, reason: 'The website name has unusual characters. Use the plain address.' };
  for (const k of [...p.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$)/i.test(k)) p.searchParams.delete(k);
  p.hash = '';
  return { ok: true, url: p.toString(), host: host.replace(/^www\./, '') };
}

/** The website name to show for an outside listing, e.g. "arojobs.com". From the source page link, else the apply link. */
export function sourceHost(job: { source_url?: string | null; apply_url?: string | null }): string | null {
  for (const u of [job.source_url, job.apply_url]) {
    const s = safeUrl(u); if (!s) continue;
    try { return new URL(s).hostname.toLowerCase().replace(/^www\./, ''); } catch { /* next */ }
  }
  return null;
}
