# KaushalSetu: configuration and how things work

## Run locally
    npm install
    npm run dev        # http://localhost:5173
    npm test           # unit tests (matching, filters, analysis, recommendations)

## Database
Run `supabase/setup_all.sql` in the Supabase SQL editor (idempotent). Migrations 006 and 007 add profile data, certificates,
resume storage, job sources, learning resources and RLS.

## Things only you can configure (never put these in frontend code)
1. **Google sign-in**: Google Cloud OAuth client, then Supabase > Authentication > Providers > Google. Redirect URL:
   `https://oilkuglnrxchaszcrtwz.supabase.co/auth/v1/callback`. Add `http://localhost:5173` to Auth > URL Configuration.
2. **Edge functions** (deploy with the Supabase CLI from this folder):
       supabase functions deploy analyze-profile
       supabase functions deploy sync-occupee --no-verify-jwt
       supabase functions deploy delete-account
   (`occupee-jobs` is deployed already and is not changed here.)
3. **Occupee jobs**: no key or secret needed. See the Occupee section below.
4. **AI analysis (optional)**:
       supabase secrets set AI_PROVIDER=anthropic AI_API_KEY=... AI_MODEL=<model id>
   (`AI_PROVIDER=openai` plus optional `AI_BASE_URL` works for OpenAI-compatible APIs.) Without it the app shows a rule-based
   analysis clearly labelled "Rule-based analysis (AI not configured)".
5. Make yourself admin: `update profiles set role='admin' where email='you@example.com';`

## Matching algorithm (src/lib/matching.ts)
Weights: skills 35, location 20, interests 10, education 10, experience 10, certificates 10, languages 5.
A component counts only when both the job and the candidate have data for it. The percentage is the weighted average of the
counted components. It is shown only when counted weight is at least 40; otherwise "No match score". Job details show the breakdown.

## Where job data comes from
Employers posting on the site; staff-verified listings (/admin/jobs); the Occupee public API. No scraping, no generated jobs.
Occupee jobs link to the Occupee listing to apply. Salary is shown only when Occupee states a monthly rupee figure.

## Known gaps
- No verified online courses for trades (tailoring, plumbing, ...) are in the catalogue; the Skill India training-centre finder is listed instead. Admins can add resources.
- Job volume near Moodbidri depends on what Occupee returns plus staff-added listings.
- Employer PostJob form does not yet have category/education fields (they are inferred from the text).

## Security and reliability checklist (what is done)
| # | Item | Status |
|---|------|--------|
| 1 | API keys in frontend | Only the public anon key is in the frontend. Service-role and AI keys live in Edge Function secrets. |
| 2 | Auth / role checks | Row level security on every table, plus column-protecting triggers (008, 009). Route guards are for UX only. |
| 3 | SQL injection | All queries go through the Supabase client (parameterised). Search terms used inside filters are cleaned by `filterTerm`. |
| 4 | XSS | No raw HTML rendering. Only http(s) links are rendered (`safeUrl`) and the database rejects other schemes (010). |
| 5 | Passwords | Hashed (bcrypt) by Supabase Auth. Never stored by this app. Turn on leaked-password protection in the dashboard. |
| 6 | CORS | Edge functions only answer your own origins: set `ALLOWED_ORIGINS`. |
| 7 | .env on GitHub | `.env` and `.env.*` are git-ignored. If a key ever reached GitHub, rotate it. |
| 8 | Rate limits | Supabase Auth has built-in limits. AI analysis is limited to once a minute per user. Sync is admin-only. |
| 9 | IDOR | RLS restricts rows to owner / admin / the employer the candidate applied to. Test: `supabase/tests/security.sql`. |
| 10 | Packages | `npm audit` shows 0 known vulnerabilities (react-router-dom upgraded). CI fails on high severity. |
| 11 | Schema planning | Versioned migrations in `supabase/migrations`. |
| 12 | N+1 / indexes | Saved-job state loads once (not per card). Indexes added in 010. |
| 13 | Caching | Jobs, sources and courses cached in memory for 1 to 5 minutes. |
| 14 | Error handling | Error boundary on the whole app; fetch errors are shown to the user. |
| 15 | Logs / monitoring | App errors go to `client_errors`; admins see them on /admin/jobs. Supabase Logs cover the database and functions. |
| 16 | Backups | Supabase daily backups (check your plan; point-in-time recovery is a paid add-on). Manual dump: `scripts/backup.sh`. |
| 17 | Tests | `npm test` (27 unit tests) and `supabase/tests/security.sql`. |
| 18-20 | Structure / regressions | GitHub Actions CI runs typecheck, lint, tests, build and audit on every push. |

Security headers: `public/_headers` works on Netlify and Cloudflare Pages. On other hosts copy the same headers into the host's settings.


## Occupee jobs

- `occupee-jobs` (your existing function) reads the live Occupee API. `sync-occupee` calls it and keeps a stored copy in the `jobs` table (`source = 'occupee'`), so saved jobs, recommendations and counts work on them.
- No secrets are needed. The Jobs page asks for a refresh when the stored copy is older than 30 minutes. The function allows one run per 30 minutes. An admin can force a run with "Sync Occupee now" on `/admin/jobs`.
- Only jobs in our 13 towns are stored. A job that Occupee stops listing is closed, but only after a clean run that returned jobs.
- The mapping lives in `supabase/functions/_shared/occupee_map.ts` and is used by both the website and the function.

## AI analysis, resume reading and skill gap

- `analyze-profile` (deployed) needs ONE secret to switch on AI: `AI_API_KEY` (Supabase > Edge Functions > Secrets). Without it the app shows the labelled rule-based analysis.
- Default provider is Anthropic with model `claude-haiku-5-5`. Optional secrets: `AI_PROVIDER` (`anthropic` or `openai`), `AI_MODEL`, `AI_BASE_URL`.
- Resume reading works with the `anthropic` provider only (it reads PDFs directly). It happens only when the person presses "Analyse with my resume" on the analysis page, after a notice that the file is sent to the AI service. The automatic analysis never sends the resume. Name, phone and email from the profile are never sent.
- The AI writes its text in the language chosen in the menu (English, Hindi or Kannada).
- The skill gap section needs no AI. It counts skills asked for by real open jobs near Moodbidri, removes the ones the person has, and attaches only courses that exist in `learning_resources`.

## Languages

English, Hindi and Kannada. Menu, home page, Jobs page and analysis page are translated (`LanguageContext.tsx`, `lib/i18nExtra.ts`). Other pages show English. The translations were written by Claude: ask a Kannada speaker and a Hindi speaker to read them before launch. Rule-based analysis text stays in English; AI analysis is written in the chosen language.

## Security pass 2 (migration 013)
- **Company private fields**: GST number, webhook address and API-key hash now live in `company_private`, readable only by that company and admins. The public `companies` table no longer has these columns.
- **Form spam limits**: contact, share-a-job and error-log inserts are limited per network (5 per hour for contact and share-a-job) with a site-wide cap as a backstop. The network address is read from request headers (`cf-connecting-ip`, then `x-real-ip`, then `x-forwarded-for`); this was tested with simulated headers, not through the live API.
- **Database functions**: the internal trigger functions can no longer be called through the API. `is_admin()` stays callable by signed-in users because the access rules use it; signed-out visitors can no longer call it. Signed-out visitors have read access to the public catalogue and insert-only access to the three forms.
- **AI daily cap**: `analyze-profile` allows 10 AI analyses per person per day and 300 per day for the whole site (India time). Change with the secrets `AI_DAILY_PER_USER` and `AI_DAILY_TOTAL`. If the counter cannot be reached, no AI call is made.
- Company API keys are now stored as a SHA-256 hash and generated with the browser's secure random source.

## Part B additions
- **Forgot / reset password** (`/forgot-password`, `/reset-password`): uses Supabase's reset email. It needs working email sending. Supabase's built-in mailer is heavily limited, so set up custom SMTP (for example Brevo) under Authentication > SMTP, and add `http://localhost:5173/**` and your real site address under Authentication > URL Configuration > Redirect URLs.
- **Privacy Policy and Terms** (`/privacy`, `/terms`): plain-language drafts written for how this site works. Have a lawyer read them before launch.
- **Download my data / Delete my account** (Settings, also `/settings` for employers and trainers): download is done in the browser; deletion calls the `delete-account` function, which removes the resume and certificate files and the account (everything else deletes by cascade). Admin accounts cannot delete themselves here.
- **SEO files**: `npm run build` runs `scripts/seo.mjs`, which writes `public/robots.txt` and, when `VITE_SITE_URL` is set, `public/sitemap.xml`.
- **WhatsApp share** on job cards and job pages. Link previews in WhatsApp show the general site title, because the site is a single-page app and WhatsApp does not run scripts.
- **Jobs list** now reads past 1000 rows (up to 5000) in pages of 1000.
- **Occupee sync**: `sync-occupee` forwards the caller's token to `occupee-jobs` (the 401 problem), and maps Occupee job types onto the four types the database accepts. `sync-jobs` (old Adzuna function) is retired and answers 410; delete it in the dashboard when convenient.
