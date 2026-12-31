import CareerJobs from '@/components/CareerJobs';
import { youtubeSearch } from '@/lib/careerJobs';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Sparkles, Info, CheckCircle2, TrendingUp, Briefcase, Map, Target, FileText, ExternalLink } from 'lucide-react';
import { useCandidate } from '@/hooks/useCandidate';
import { useAnalysis } from '@/hooks/useAnalysis';
import { useRecommendations, useProgress, useResources } from '@/hooks/useRecommendations';
import { useLocalJobs } from '@/hooks/useLocalJobs';
import { useLang } from '@/context/LanguageContext';
import { fillText as fill } from '@/lib/i18nExtra';
import { computeSkillGap, withCourses } from '@/lib/skillGap';
import { normalizeSkills } from '../../../supabase/functions/_shared/taxonomy';
import { safeUrl } from '@/lib/safe';
import ResourceCard from '@/components/ResourceCard';

export function EngineBadge({ engine, model }: { engine: 'ai' | 'rules'; model: string | null }) {
  const { tx } = useLang();
  return engine === 'ai'
    ? <span className="badge bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400"><Sparkles className="mr-1 h-3 w-3" />{tx("AI analysis")}{model ? ` (${model})` : ''}</span>
    : <span className="badge bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">Rule-based analysis (AI not configured)</span>;
}

export default function Analysis() {
  const { data, loading, userId } = useCandidate();
  const { lang, tx } = useLang();
  // Skill gap: counted from real open jobs near Moodbidri (stored Occupee jobs, live Occupee jobs, employer and staff jobs).
  const { jobs: localJobs, loading: jobsLoading } = useLocalJobs();
  const { resources } = useResources();
  const gapBase = useMemo(() => computeSkillGap(localJobs, { skills: data.skills, educationLevel: data.educationLevel }), [localJobs, data.skills, data.educationLevel]);
  const gap = useMemo(() => withCourses(gapBase, resources), [gapBase, resources]);
  const extras = useMemo(() => ({ lang, market: gapBase.items.map((i) => ({ skill: i.skill, jobs: i.jobs })), considered: gapBase.considered }), [lang, gapBase]);
  const { result, busy, aiStatus, aiMessage, resumeNote, regenerate, stale } = useAnalysis(userId, data, !loading && !jobsLoading, extras);
  const { recs } = useRecommendations(data, result?.analysis ?? null, userId);
  const { progress, setStatus } = useProgress(userId);

  if (loading || busy || !result) {
    return <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-gray-500"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /><p>{tx('Analysing your profile…')}</p></div>;
  }
  const a = result.analysis;
  const free = recs.filter((r) => r.resource.cost_type !== 'paid').slice(0, 4);
  const paid = recs.filter((r) => r.resource.cost_type === 'paid').slice(0, 2);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold text-gray-900 dark:text-white">{tx('Your AI Career Agent')}</h1><EngineBadge engine={result.engine} model={result.model} /></div>
        <p className="text-gray-700 dark:text-gray-300">{a.summary}</p>
        {result.engine === 'rules' && aiStatus !== 'ok' && (
          <p className="flex items-start gap-2 rounded-lg bg-gray-100 p-3 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300"><Info className="mt-0.5 h-4 w-4 shrink-0" />
            {tx("This analysis was made by fixed rules from the information in your profile, not by an AI model.")} {aiStatus === 'failed' ? `AI was tried but failed: ${aiMessage}` : aiMessage}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span>{tx("Generated")} {new Date(result.generatedAt).toLocaleString()}</span>
          {stale && <span className="text-accent-700">{tx('Your profile or language changed since then.')}</span>}
          <button className="btn-secondary !px-3 !py-1.5" onClick={() => regenerate()}><RefreshCw className="h-3.5 w-3.5" /> {tx('Refresh')}</button>
        </div>
      </header>


      <section className="card">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><FileText className="h-5 w-5" /> {tx('Let AI read your resume')}</h2>
        {data.resume ? (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-300">{tx('Optional. Your resume file will be sent to the AI service so it can read it. It may contain your name, phone number and email. Do this only if you are comfortable with that.')}</p>
            <button className="btn-primary mt-3" onClick={() => regenerate({ includeResume: true })}><Sparkles className="h-4 w-4" /> {tx('Analyse with my resume')}</button>
          </>
        ) : (
          <p className="text-sm text-gray-500">{tx('Upload a PDF resume in your profile to use this.')} <Link to="/candidate/profile" className="underline">{tx('Edit my profile')}</Link></p>
        )}
        {resumeNote && <p className="mt-2 text-sm text-gray-500">{resumeNote}</p>}
      </section>

      {a.resume && (
        <section className="card space-y-4">
          <h2 className="flex items-center gap-2 font-semibold"><FileText className="h-5 w-5" /> {tx('AI read your resume')}</h2>
          {a.resume.skillsFound.length > 0 && (() => {
            const mine = new Set(normalizeSkills(data.skills));
            const missing = a.resume!.skillsFound.filter((s) => !mine.has(s));
            return (
              <div>
                <p className="mb-1 text-sm font-medium">{tx('Skills written in your resume')}</p>
                <div className="flex flex-wrap gap-1.5">{a.resume!.skillsFound.map((s) => <span key={s} className={`badge ${mine.has(s) ? 'bg-success-50 text-success-700' : 'bg-accent-100 text-accent-800'}`}>{s}</span>)}</div>
                {missing.length > 0 && <p className="mt-2 text-sm text-gray-500">{missing.join(', ')}: {tx('Not in your profile yet. Add them in your profile.')} <Link to="/candidate/profile" className="underline">{tx('Edit my profile')}</Link></p>}
              </div>
            );
          })()}
          {a.resume.tips.length > 0 && <div><p className="mb-1 text-sm font-medium">{tx('Tips to improve your resume')}</p><ul className="list-disc pl-5 text-sm text-gray-600 dark:text-gray-300">{a.resume.tips.map((t) => <li key={t}>{t}</li>)}</ul></div>}
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><CheckCircle2 className="h-5 w-5 text-success-600" /> {tx('Strengths')}</h2>
          {a.strengths.length ? <ul className="space-y-2">{a.strengths.map((s) => <li key={s.title}><p className="text-sm font-medium">{s.title}</p><p className="text-sm text-gray-500">{s.detail}</p></li>)}</ul> : <p className="text-sm text-gray-500">{tx("Add skills to your profile to see strengths.")}</p>}</section>
        <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><TrendingUp className="h-5 w-5 text-accent-600" /> {tx('Skills to improve')}</h2>
          <ul className="space-y-2">{a.improvements.map((s) => <li key={s.title}><p className="text-sm font-medium">{s.title}</p><p className="text-sm text-gray-500">{s.detail}</p></li>)}</ul></section>
      </div>

      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Briefcase className="h-5 w-5" /> {tx('Suitable job categories')}</h2>
        {a.suitableCategories.length ? <div className="grid gap-3 sm:grid-cols-2">{a.suitableCategories.map((c) => (
          <Link key={c.id} to={`/jobs?category=${c.id}`} className="rounded-lg border border-gray-200 p-3 hover:border-primary-600 dark:border-gray-800">
            <p className="font-medium">{c.label}</p><p className="text-sm text-gray-500">{c.reason}</p></Link>))}</div>
          : <p className="text-sm text-gray-500">{tx("Pick skills and interests in your profile to see suitable categories.")}</p>}</section>


      <CareerJobs jobs={localJobs} data={data} />

      <section className="card">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><Target className="h-5 w-5 text-primary-600" /> {tx('Skill gap from real jobs near you')}</h2>
        {gap.considered === 0 ? <p className="text-sm text-gray-500">{tx('There are no open jobs to compare with yet. Check again after jobs are added.')}</p> : (
          <>
            <p className="mb-3 text-sm text-gray-500">{fill(tx('Counted from {n} open jobs in Moodbidri and nearby that fit your education. These are skills those jobs ask for that are not in your profile.'), { n: gap.considered })}</p>
            {gap.items.length === 0 ? <p className="text-sm text-gray-500">{tx('You already have every skill that these jobs ask for.')}</p> : (
              <ul className="space-y-3">{gap.items.map((g) => (
                <li key={g.skill} className="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{g.skill}</p>
                    <span className="badge bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400">{fill(tx('Asked for in {n} of {total} jobs'), { n: g.jobs, total: gap.considered })}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{fill(tx('For example: {titles}'), { titles: g.titles.join(', ') })}</p>
                  {g.courses.length > 0 ? (
                    <div className="mt-2"><p className="text-xs font-semibold text-gray-500">{tx('Verified courses for this skill')}</p>
                      <ul className="mt-1 space-y-1 text-sm">{g.courses.map((c) => {
                        const href = safeUrl(c.url);
                        return <li key={c.id}>{href ? <a className="inline-flex items-center gap-1 text-primary-700 underline dark:text-accent-400" href={href} target="_blank" rel="noopener noreferrer">{c.title} <ExternalLink className="h-3 w-3" /></a> : c.title}<span className="text-gray-500"> · {c.provider} · {c.cost_type === 'paid' ? tx('Paid') : c.cost_type === 'free' ? tx('Free') : c.cost_type === 'freemium' ? 'Free to learn' : 'Cost varies'}</span></li>;
                      })}</ul></div>
                  ) : <p className="mt-2 text-xs text-gray-500">{tx('No verified course for this skill in our list yet. You can look for a training centre near you.')} <Link className="underline" to="/courses">{tx('Find a training centre')}</Link></p>}
                </li>))}</ul>
            )}
          </>
        )}
      </section>

      <section className="card"><h2 className="mb-3 font-semibold">{tx('Recommended skills to learn')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">{a.skillsToLearn.map((s) => <div key={s.skill} className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/60"><p className="font-medium">{s.skill}</p><p className="text-sm text-gray-500">{s.reason}</p><a className="mt-1 inline-block text-sm text-primary-700 underline dark:text-accent-400" href={youtubeSearch(s.skill, lang)} target="_blank" rel="noopener noreferrer">{tx('Search free videos on YouTube')}</a></div>)}</div></section>

      <section className="card"><h2 className="mb-4 flex items-center gap-2 font-semibold"><Map className="h-5 w-5" /> {tx('Your learning roadmap')}</h2>
        <ol className="space-y-4 border-l-2 border-primary-200 pl-5 dark:border-gray-700">{a.roadmap.map((r) => (
          <li key={r.phase}><p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-accent-400">{r.phase}</p><p className="font-medium">{r.title}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-gray-600 dark:text-gray-300">{r.actions.map((x) => <li key={x}>{x}</li>)}</ul>
            {r.skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{r.skills.map((s) => <span key={s} className="badge bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400">{s}</span>)}</div>}</li>))}</ol></section>

      <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{tx('Recommended courses')}</h2><Link to="/courses" className="text-sm text-primary-700 hover:underline dark:text-accent-400">{tx('See all')}</Link></div>
        {free.length + paid.length === 0 && <p className="text-sm text-gray-500">{tx("No verified course in our catalogue matches your profile yet. See")} <Link className="underline" to="/courses">{tx("all courses")}</Link> {tx("or find a training centre.")}</p>}
        {free.length > 0 && <><h3 className="text-sm font-semibold text-gray-500">{tx('Free')}</h3><div className="grid gap-4 md:grid-cols-2">{free.map((r) => <ResourceCard key={r.resource.id} resource={r.resource} reasons={r.reasons} status={progress[r.resource.id]?.status} onStatus={(s) => setStatus(r.resource.id, s)} />)}</div></>}
        {paid.length > 0 && <><h3 className="text-sm font-semibold text-gray-500">{tx('Paid')}</h3><div className="grid gap-4 md:grid-cols-2">{paid.map((r) => <ResourceCard key={r.resource.id} resource={r.resource} reasons={r.reasons} status={progress[r.resource.id]?.status} onStatus={(s) => setStatus(r.resource.id, s)} />)}</div></>}
      </section>

      <div className="flex flex-wrap gap-3"><Link to="/candidate/dashboard" className="btn-primary">{tx('Go to my dashboard')}</Link><Link to="/jobs" className="btn-secondary">{tx('Find jobs for me')}</Link></div>
    </div>
  );
}
