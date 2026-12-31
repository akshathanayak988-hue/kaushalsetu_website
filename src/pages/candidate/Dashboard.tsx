import { useLang } from '@/context/LanguageContext';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Sparkles, MapPin, Bookmark, Map as MapIcon, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useCandidate } from '@/hooks/useCandidate';
import { useAnalysis } from '@/hooks/useAnalysis';
import { useProgress, useRecommendations } from '@/hooks/useRecommendations';
import JobCard from '@/components/JobCard';
import ResourceCard from '@/components/ResourceCard';
import { EngineBadge } from '@/pages/candidate/Analysis';
import { profileCompletion } from '@/lib/profile';
import { matchJob } from '@/lib/matching';
import { isExpired } from '@/lib/jobFilters';
import type { Job } from '@/lib/types';

const Section = ({ title, to, link, children }: { title: string; to?: string; link?: string; children: React.ReactNode }) => (
  <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
    {to && <Link to={to} className="flex items-center gap-1 text-sm text-primary-700 hover:underline dark:text-accent-400">{link ?? 'See all'} <ArrowRight className="h-3.5 w-3.5" /></Link>}</div>{children}</section>
);
const Empty = ({ children }: { children: React.ReactNode }) => <div className="card text-sm text-gray-500">{children}</div>;

export default function Dashboard() {
  const { tx } = useLang();
  const { profile } = useAuth();
  const { data, loading, userId } = useCandidate();
  const { result } = useAnalysis(userId, data, !loading);
  const { recs } = useRecommendations(data, result?.analysis ?? null, userId);
  const { progress, setStatus } = useProgress(userId);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [saved, setSaved] = useState<Job[]>([]);

  useEffect(() => {
    if (!userId) return;
    supabase.from('jobs').select('*, company:companies(*)').eq('status', 'open').order('created_at', { ascending: false }).limit(300).then(({ data: d }) => setJobs((d as Job[]) ?? []));
    supabase.from('saved_jobs').select('job:jobs(*, company:companies(*))').eq('user_id', userId).order('created_at', { ascending: false }).limit(4)
      .then(({ data: d }) => setSaved(((d ?? []) as unknown as { job: Job | null }[]).map((x) => x.job).filter(Boolean) as Job[]));
  }, [userId]);

  const live = useMemo(() => (jobs ?? []).filter((j) => !isExpired(j)), [jobs]);
  const top = useMemo(() => live.map((job) => ({ job, match: matchJob(job, data) })).filter((r) => r.match.score !== null).sort((a, b) => b.match.score! - a.match.score!).slice(0, 3), [live, data]);
  const recent = live.slice(0, 3);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  const c = profileCompletion(data);
  const free = recs.filter((r) => r.resource.cost_type !== 'paid').slice(0, 2);
  const paid = recs.filter((r) => r.resource.cost_type === 'paid').slice(0, 2);
  const a = result?.analysis;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-gray-900 dark:text-white">{tx("Welcome,")} {profile?.name?.split(' ')[0] ?? 'there'}</h1>
          <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">{data.city && <><MapPin className="h-4 w-4" /> {data.city}</>}</p></div>
        <div className="w-full max-w-xs"><div className="mb-1 flex justify-between text-sm"><span>{tx("Profile")} {c.percent}% complete</span>{c.percent < 100 && <Link to="/candidate/profile" className="text-primary-700 underline dark:text-accent-400">{tx("Complete")}</Link>}</div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"><div className="h-full bg-primary-700 dark:bg-accent-500" style={{ width: `${c.percent}%` }} /></div></div>
      </header>

      <Section title={tx("Your AI summary")} to="/candidate/analysis" link="Full analysis">
        {a ? <div className="card space-y-2"><div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent-600" /><EngineBadge engine={result!.engine} model={result!.model} /></div><p className="text-sm text-gray-700 dark:text-gray-300">{a.summary}</p></div>
          : <Empty>{tx("Preparing your analysis…")}</Empty>}
      </Section>

      <Section title={tx("Top job matches")} to="/candidate/recommendations">
        {jobs === null ? <Empty>Loading…</Empty> : top.length ? <div className="grid gap-4 md:grid-cols-3">{top.map(({ job, match }) => <JobCard key={job.id} job={job} match={match} />)}</div>
          : <Empty>{live.length ? tx("No listing has enough information to score against your profile yet.") : tx("There are no live job listings right now. We never show made-up jobs; check back soon.")}</Empty>}
      </Section>

      <Section title={tx("Recent jobs near you")} to="/jobs">
        {jobs === null ? <Empty>Loading…</Empty> : recent.length ? <div className="grid gap-4 md:grid-cols-3">{recent.map((job) => <JobCard key={job.id} job={job} match={matchJob(job, data)} />)}</div> : <Empty>{tx("No live listings yet.")}</Empty>}
      </Section>

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title={tx("Free courses for you")} to="/courses">{free.length ? <div className="space-y-4">{free.map((r) => <ResourceCard key={r.resource.id} resource={r.resource} reasons={r.reasons.slice(0, 2)} status={progress[r.resource.id]?.status} onStatus={(s) => setStatus(r.resource.id, s)} />)}</div> : <Empty>{tx("No verified free course matches your profile yet.")}</Empty>}</Section>
        <Section title={tx("Paid courses for you")} to="/courses">{paid.length ? <div className="space-y-4">{paid.map((r) => <ResourceCard key={r.resource.id} resource={r.resource} reasons={r.reasons.slice(0, 2)} status={progress[r.resource.id]?.status} onStatus={(s) => setStatus(r.resource.id, s)} />)}</div> : <Empty>{tx("No paid course is needed or matched right now.")}</Empty>}</Section>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="Skills to improve" to="/candidate/skills">{a?.skillsToLearn.length ? <div className="card"><ul className="space-y-2 text-sm">{a.skillsToLearn.slice(0, 4).map((s) => <li key={s.skill}><span className="font-medium">{s.skill}</span> <span className="text-gray-500">– {s.reason}</span></li>)}</ul></div> : <Empty>{tx("Add skills to see suggestions.")}</Empty>}</Section>
        <Section title={tx("Learning roadmap")} to="/candidate/analysis" link="Details">{a ? <div className="card"><ol className="space-y-3 text-sm">{a.roadmap.map((r) => <li key={r.phase} className="flex gap-2"><MapIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" /><span><span className="font-medium">{r.phase}:</span> {r.title}</span></li>)}</ol></div> : <Empty>{tx("Preparing…")}</Empty>}</Section>
      </div>

      <Section title={tx("Saved jobs")} to="/candidate/saved">
        {saved.length ? <div className="grid gap-4 md:grid-cols-2">{saved.map((job) => <JobCard key={job.id} job={job} match={matchJob(job, data)} />)}</div> : <Empty><Bookmark className="mr-1 inline h-4 w-4" /> {tx("You have not saved any jobs yet.")}</Empty>}
      </Section>
    </div>
  );
}
