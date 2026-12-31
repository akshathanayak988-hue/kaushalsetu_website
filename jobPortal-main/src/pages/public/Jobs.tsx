import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Search, MapPin, AlertTriangle, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cached, clearCache, timed } from '@/lib/cache';
import { useAuth } from '@/context/AuthContext';
import { useCandidate } from '@/hooks/useCandidate';
import { useLang } from '@/context/LanguageContext';
import { fillText } from '@/lib/i18nExtra';
import JobCard, { SOURCE_LABEL } from '@/components/JobCard';
import Pagination from '@/components/Pagination';
import { GridSkeleton } from '@/components/Loader';
import { DEFAULT_FILTERS, hasActiveFilters, jobPassesFilters, isExpired, dedupeJobs, moodbidriRank, type JobFilters } from '@/lib/jobFilters';
import { matchJob, type MatchResult } from '@/lib/matching';
import { loadOccupeeJobs, mergeStoredAndLive } from '@/lib/occupee';
import type { Job, JobSource } from '@/lib/types';
import { EDUCATION_LEVELS, JOB_CATEGORIES, PLACES } from '../../../supabase/functions/_shared/taxonomy';

const PAGE_SIZE = 12;
const JOB_TYPES = ['full-time', 'part-time', 'internship', 'contract'];
const SALARIES = [5000, 10000, 15000, 20000, 30000];

/** Supabase returns at most 1000 rows per request, so read in pages of 1000 (newest first) up to 5000 jobs. */
async function fetchAllOpen(sig: AbortSignal): Promise<{ data: Job[] | null; error: { message: string } | null }> {
  const all: Job[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data, error } = await supabase.from('jobs').select('*, company:companies(*)').eq('status', 'open').order('created_at', { ascending: false }).order('id').range(from, from + 999).abortSignal(sig);
    if (error) return { data: null, error };
    all.push(...((data as Job[]) ?? []));
    if (!data || data.length < 1000) break;
  }
  return { data: all, error: null };
}

const fetchStored = () => Promise.allSettled([
  cached('jobs:open', 60_000, () => timed<Job[]>((sig) => fetchAllOpen(sig))),
  cached('jobs:sources', 60_000, () => timed<JobSource[]>((sig) => supabase.from('job_sources').select('*').abortSignal(sig))),
]);
const STALE_MS = 30 * 60_000; // same limit the sync-occupee function enforces

function fromParams(sp: URLSearchParams): JobFilters {
  return {
    ...DEFAULT_FILTERS,
    q: sp.get('q') || sp.get('skill') || '',
    location: sp.get('location') || sp.get('city') || '',
    category: sp.get('category') || '',
    jobType: sp.get('jobType') || '',
    education: sp.get('education') || '',
    experience: (sp.get('experience') as JobFilters['experience']) || '',
    minSalary: sp.get('minSalary') ? Number(sp.get('minSalary')) : null,
    source: sp.get('source') || '',
  };
}

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const { profile } = useAuth();
  const { tx } = useLang();
  const isCandidate = profile?.role === 'candidate';
  const { data: cand, loading: candLoading } = useCandidate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [feedJobs, setFeedJobs] = useState<Job[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedNote, setFeedNote] = useState('');
  const [sources, setSources] = useState<JobSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<JobFilters>(() => fromParams(sp));
  const [sort, setSort] = useState<'match' | 'newest'>('match');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Only the newest request may update the page, so a slow old request cannot overwrite a newer one.
  const runId = useRef(0);
  async function load(force = false) {
    const id = ++runId.current;
    setLoading(true); setError(''); setFeedNote(''); setFeedLoading(true);
    if (force) clearCache('jobs:');
    // Occupee jobs load on their own: a slow or failing Occupee never holds back the main list, and the main list never holds back Occupee.
    loadOccupeeJobs().then(
      (r) => { if (id === runId.current) { setFeedJobs(r.jobs); setFeedNote(r.note ?? ''); setFeedLoading(false); } },
      (e) => { if (id === runId.current) { setFeedNote(e instanceof Error ? e.message : 'Occupee jobs could not be loaded right now.'); setFeedLoading(false); } },
    );
    // The two requests are independent: if the source list fails, the jobs still show.
    // A failed request is never cached, and neither request can wait forever.
    const [j, s] = await fetchStored();
    if (id !== runId.current) return;
    if (j.status === 'fulfilled') setJobs(j.value);
    else setError(j.reason instanceof Error ? j.reason.message : 'Something went wrong');
    if (s.status === 'fulfilled') { setSources(s.value); refreshStored(s.value, id); }
    setLoading(false);
  }

  // Occupee jobs are also kept in our database (the sync-occupee function). If that copy is older than 30 minutes, ask for a refresh once,
  // in the background, then quietly reload. The page already shows jobs meanwhile, and a failure here is ignored.
  const refreshed = useRef(false);
  async function refreshStored(list: JobSource[], id: number) {
    const occ = list.find((x) => x.key === 'occupee');
    const stale = !!occ && occ.enabled && (!occ.last_sync_at || Date.now() - new Date(occ.last_sync_at).getTime() > STALE_MS);
    if (!stale || refreshed.current) return;
    refreshed.current = true;
    try {
      const { data, error } = await supabase.functions.invoke('sync-occupee', { body: {} });
      if (error || !data?.ok || data.skipped || id !== runId.current) return;
      clearCache('jobs:open'); clearCache('jobs:sources');
      const [j2, s2] = await fetchStored();
      if (id !== runId.current) return;
      if (j2.status === 'fulfilled') setJobs(j2.value);
      if (s2.status === 'fulfilled') setSources(s2.value);
    } catch { /* background refresh only */ }
  }
  const cancelLoad = () => { runId.current++; };
  useEffect(() => { load(); return cancelLoad; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the URL in step with the filters so results can be bookmarked and shared.
  useEffect(() => {
    const p = new URLSearchParams();
    (Object.entries(filters) as [string, string | number | null][]).forEach(([k, v]) => { if (v !== '' && v !== null) p.set(k, String(v)); });
    setSp(p, { replace: true });
  }, [filters, setSp]);

  const set = <K extends keyof JobFilters>(k: K, v: JobFilters[K]) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const clear = () => { setFilters(DEFAULT_FILTERS); setPage(1); };

  // A live Occupee job that is already stored in our database is shown once, from the database (so Save and recommendations work on it).
  const allJobs = useMemo(() => mergeStoredAndLive(jobs, feedJobs), [jobs, feedJobs]);
  const canMatch = isCandidate && !candLoading;
  const visible = useMemo(() => {
    const now = Date.now();
    const rows = dedupeJobs(allJobs).filter((j) => !isExpired(j, now) && jobPassesFilters(j, filters)).map((job) => ({ job, match: canMatch ? matchJob(job, cand) : undefined }));
    // Moodbidri jobs always come first, then towns by distance from Moodbidri (nearby towns, Mangaluru, Udupi). Inside the same town,
    // sorting by match puts the better match first. (Array.sort is stable.)
    rows.sort((a, b) => moodbidriRank(a.job) - moodbidriRank(b.job) || (canMatch && sort === 'match' ? (b.match!.score ?? -1) - (a.match!.score ?? -1) : 0));
    return rows;
  }, [allJobs, filters, canMatch, cand, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const shown = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const sourceOptions = useMemo(() => {
    const m = new Map<string, string>(sources.map((x) => [x.key, x.name]));
    allJobs.forEach((j) => { if (!m.has(j.source)) m.set(j.source, SOURCE_LABEL[j.source]?.replace(/^Via /, '') ?? j.source); });
    return [...m.entries()];
  }, [sources, allJobs]);
  const syncInfo = sources.filter((s) => s.key !== 'employer' && s.key !== 'admin');
  const active = hasActiveFilters(filters);
  const sel = 'input-field';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{tx('Jobs in Moodbidri and nearby')}</h1>
        <p className="mt-1 text-sm text-gray-500"><Link to="/share-job" className="font-medium text-primary-700 underline dark:text-accent-400">{tx('Hiring? Share your job for free')}</Link></p>
        <p className="mt-1 text-sm text-gray-500" aria-live="polite">{loading ? tx('Loading…') : `${fillText(tx(visible.length === 1 ? '{n} job found' : '{n} jobs found'), { n: visible.length })}${active ? tx(' with your filters') : ''}${feedLoading ? tx(' (still checking Occupee…)') : ''}`}</p>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input type="search" aria-label={tx('Search by job title or employer')} value={filters.q} onChange={(e) => set('q', e.target.value)} placeholder={tx('Search by job title or employer')} className="input-field pl-10" /></div>
        <div className="relative flex-1"><MapPin className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input list="job-places" aria-label={tx('Location')} value={filters.location} onChange={(e) => set('location', e.target.value)} placeholder={tx('Location (e.g. Moodbidri, Mangaluru)')} className="input-field pl-10" />
          <datalist id="job-places">{PLACES.map((p) => <option key={p.name} value={p.name} />)}</datalist></div>
        <button className="btn-secondary lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal className="h-4 w-4" /> {tx('Filters')}</button>
      </div>

      <div className="flex gap-6">
        <aside className={`fixed inset-0 z-40 flex-shrink-0 overflow-y-auto bg-white p-4 transition-transform dark:bg-gray-900 lg:sticky lg:top-20 lg:z-auto lg:w-64 lg:self-start lg:bg-transparent lg:p-0 lg:translate-x-0 lg:dark:bg-transparent ${showFilters ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white"><SlidersHorizontal className="h-5 w-5" /> {tx('Filters')}</h2>
            <button className="lg:hidden" aria-label={tx('Close filters')} onClick={() => setShowFilters(false)}><X className="h-5 w-5" /></button>
          </div>
          <div className="space-y-4 text-sm">
            <label className="block"><span className="mb-1 block font-medium">{tx('Job category')}</span>
              <select className={sel} value={filters.category} onChange={(e) => set('category', e.target.value)}><option value="">{tx('All categories')}</option>{JOB_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{tx(c.label)}</option>)}</select></label>
            <label className="block"><span className="mb-1 block font-medium">{tx('Minimum salary (per month)')}</span>
              <select className={sel} value={filters.minSalary ?? ''} onChange={(e) => set('minSalary', e.target.value ? Number(e.target.value) : null)}><option value="">{tx('Any')}</option>{SALARIES.map((s) => <option key={s} value={s}>₹{s.toLocaleString('en-IN')}+</option>)}</select>
              <span className="mt-1 block text-xs text-gray-500">{tx('Jobs without a stated salary are hidden when this is on.')}</span></label>
            <label className="block"><span className="mb-1 block font-medium">{tx('My education')}</span>
              <select className={sel} value={filters.education} onChange={(e) => set('education', e.target.value)}><option value="">{tx('Any')}</option>{EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{tx(l)}</option>)}</select>
              <span className="mt-1 block text-xs text-gray-500">{tx('Shows jobs that need this level or lower.')}</span></label>
            <label className="block"><span className="mb-1 block font-medium">{tx('Experience')}</span>
              <select className={sel} value={filters.experience} onChange={(e) => set('experience', e.target.value as JobFilters['experience'])}><option value="">{tx('Any')}</option><option value="fresher">{tx('Fresher (none needed)')}</option><option value="upto2">{tx('Up to 2 years')}</option><option value="above2">{tx('More than 2 years')}</option></select></label>
            <label className="block"><span className="mb-1 block font-medium">{tx('Job type')}</span>
              <select className={sel} value={filters.jobType} onChange={(e) => set('jobType', e.target.value)}><option value="">{tx('All types')}</option>{JOB_TYPES.map((t) => <option key={t} value={t} className="capitalize">{tx(t)}</option>)}</select></label>
            <label className="block"><span className="mb-1 block font-medium">{tx('Source')}</span>
              <select className={sel} value={filters.source} onChange={(e) => set('source', e.target.value)}><option value="">{tx('All Sources')}</option>{sourceOptions.map(([key, name]) => <option key={key} value={key}>{tx(name)}</option>)}</select></label>
            <button className="btn-secondary w-full" onClick={clear} disabled={!active}><X className="h-4 w-4" /> {tx('Clear filters')}</button>
            <button className="btn-primary w-full lg:hidden" onClick={() => setShowFilters(false)}>{fillText(tx('Show {n} jobs'), { n: visible.length })}</button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {canMatch && (
            <div className="mb-4 flex items-center justify-end gap-2 text-sm"><label htmlFor="sort">{tx('Sort by')}</label>
              <select id="sort" className="input-field !w-auto !py-1.5" value={sort} onChange={(e) => setSort(e.target.value as 'match' | 'newest')}><option value="match">{tx('Best match')}</option><option value="newest">{tx('Newest')}</option></select></div>
          )}
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-error-200 bg-error-50 p-4 text-sm text-error-700">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-medium">{allJobs.length > 0 ? `Could not refresh jobs: ${error}` : `Could not load jobs: ${error}`}</p><button className="mt-1 underline" onClick={() => load(true)}><RefreshCw className="mr-1 inline h-3 w-3" />{tx('Try again')}</button></div></div>
          )}
          {feedNote && !error && (
            <div role="status" className="mb-4 flex items-start gap-3 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-700">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><p>{feedNote} Other jobs are shown below.</p><button className="mt-1 underline" onClick={() => load(true)}><RefreshCw className="mr-1 inline h-3 w-3" />{tx('Try again')}</button></div></div>
          )}
          {loading || (feedLoading && shown.length === 0) ? <GridSkeleton /> : shown.length > 0 ? (
            <><div className="grid gap-4 md:grid-cols-2">{shown.map(({ job, match }) => <JobCard key={job.id} job={job} match={match as MatchResult | undefined} />)}</div>
              <Pagination currentPage={page} totalPages={pages} onPageChange={(p) => { setPage(p); window.scrollTo(0, 0); }} /></>
          ) : !error && (
            <div className="card text-center">
              {allJobs.length === 0 ? (
                <>
                  <h2 className="font-semibold text-gray-900 dark:text-white">No live job listings are available right now</h2>
                  <p className="mx-auto mt-2 max-w-xl text-sm text-gray-500">We only show real listings from employers who post here, listings added by our staff after checking them, and a licensed job feed.
                    {syncInfo.length === 0 || syncInfo.every((s) => !s.last_sync_at) ? ' The job feed has not been connected or run yet, and no employer has posted a job yet.' : ` The last feed check was ${new Date(syncInfo.map((s) => s.last_sync_at).filter(Boolean).sort().pop()!).toLocaleString()}${syncInfo[0]?.last_sync_message ? ` (${syncInfo[0].last_sync_message})` : ''}.`}
                    {' '}Please check again soon. We never show made-up jobs.</p>
                </>
              ) : (
                <><h2 className="font-semibold text-gray-900 dark:text-white">{tx('No jobs match these filters')}</h2><p className="mt-2 text-sm text-gray-500">{tx('Try removing a filter.')}</p><button className="btn-primary mt-4" onClick={clear}>{tx('Clear filters')}</button></>
              )}
            </div>
          )}
          {syncInfo.some((s) => s.attribution) && <p className="mt-6 text-xs text-gray-500">{syncInfo.filter((s) => s.attribution && allJobs.some((j) => j.source === s.key)).map((s) => s.attribution).join(' · ')}</p>}
        </div>
      </div>
    </div>
  );
}
