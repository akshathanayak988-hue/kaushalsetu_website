// Writes public/robots.txt and public/sitemap.xml before a build.
// Set VITE_SITE_URL (for example https://kaushalsetu.in) in .env or the build environment. Without it, robots.txt is written
// without a Sitemap line and no sitemap is made, because a sitemap needs real, absolute addresses.
// Only fixed public pages are listed. Individual job pages change often and are not listed here.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

let site = process.env.VITE_SITE_URL ?? '';
if (!site && existsSync('.env')) {
  const m = readFileSync('.env', 'utf8').match(/^\s*VITE_SITE_URL\s*=\s*(.+)\s*$/m);
  if (m) site = m[1].trim().replace(/^["']|["']$/g, '');
}
site = site.replace(/\/+$/, '');
mkdirSync('public', { recursive: true });

const disallow = ['/admin', '/candidate/', '/company/', '/trainer/', '/settings', '/notifications', '/onboarding', '/reset-password'];
let robots = `User-agent: *\n${disallow.map((p) => `Disallow: ${p}`).join('\n')}\nAllow: /\n`;

if (/^https?:\/\//.test(site)) {
  const pages = ['/', '/jobs', '/courses', '/schemes', '/companies', '/about', '/share-job', '/register', '/privacy', '/terms'];
  const day = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${site}${p === '/' ? '/' : p}</loc><lastmod>${day}</lastmod></url>`).join('\n')}\n</urlset>\n`;
  writeFileSync('public/sitemap.xml', xml);
  robots += `\nSitemap: ${site}/sitemap.xml\n`;
  console.log(`seo: wrote robots.txt and sitemap.xml for ${site}`);
} else {
  console.log('seo: VITE_SITE_URL not set, wrote robots.txt only (no sitemap)');
}
writeFileSync('public/robots.txt', robots);
