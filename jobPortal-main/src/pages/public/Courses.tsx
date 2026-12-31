import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useCandidate } from '@/hooks/useCandidate';
import { useAnalysis } from '@/hooks/useAnalysis';
import { useProgress, useRecommendations } from '@/hooks/useRecommendations';
import ResourceCard from '@/components/ResourceCard';
import CourseCard from '@/components/CourseCard';
import { GridSkeleton } from '@/components/Loader';
import type { Course } from '@/lib/types';
import { ALL_SKILLS } from '../../../supabase/functions/_shared/taxonomy';

type Cost = '' | 'free' | 'paid';

export default function Courses() {
  const { profile } = useAuth();
  const isCandidate = profile?.role === 'candidate';
  const { data, loading: cl, userId } = useCandidate();
  const { result } = useAnalysis(isCandidate ? userId : undefined, data, isCandidate && !cl);
  const { recs, resources, loading, error } = useRecommendations(data, isCandidate ? result?.analysis ?? null : null, isCandidate ? userId : undefined);
  const { progress, setStatus } = useProgress(isCandidate ? userId : undefined);
  const [q, setQ] = useState(''); const [cost, setCost] = useState<Cost>(''); const [skill, setSkill] = useState('');
  const [local, setLocal] = useState<Course[]>([]);
  useEffect(() => { supabase.from('courses').select('*').order('created_at', { ascending: false }).limit(30).then(({ data: d }) => setLocal((d as Course[]) ?? [])); }, []);

  const recMap = useMemo(() => new Map(recs.map((r) => [r.resource.id, r])), [recs]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return resources
      .filter((r) => (!t || `${r.title} ${r.provider} ${r.description}`.toLowerCase().includes(t)))
      .filter((r) => (cost === '' ? true : cost === 'free' ? r.cost_type !== 'paid' : r.cost_type === 'paid'))
      .filter((r) => !skill || r.skills.includes(skill))
      .sort((a, b) => (recMap.get(b.id)?.score ?? -1) - (recMap.get(a.id)?.score ?? -1));
  }, [resources, q, cost, skill, recMap]);
  const active = !!(q || cost || skill);
  const top = !active && isCandidate ? recs.slice(0, 4) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Courses and training</h1>
      <p className="mt-1 text-sm text-gray-500">Every course here links to a real provider page we have checked. We do not list courses we cannot verify.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input type="search" className="input-field" placeholder="Search courses" aria-label="Search courses" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input-field sm:!w-52" aria-label="Free or paid" value={cost} onChange={(e) => setCost(e.target.value as Cost)}><option value="">Free and paid</option><option value="free">Free to learn</option><option value="paid">Paid</option></select>
        <select className="input-field sm:!w-52" aria-label="Skill" value={skill} onChange={(e) => setSkill(e.target.value)}><option value="">All skills</option>{ALL_SKILLS.map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn-secondary" disabled={!active} onClick={() => { setQ(''); setCost(''); setSkill(''); }}><X className="h-4 w-4" /> Clear filters</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-error-600">Could not load courses: {error}</p>}
      {loading ? <div className="mt-6"><GridSkeleton /></div> : (
        <>
          {top.length > 0 && <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">Recommended for you</h2>
            <div className="grid gap-4 md:grid-cols-2">{top.map((r) => <ResourceCard key={r.resource.id} resource={r.resource} reasons={r.reasons} status={progress[r.resource.id]?.status} onStatus={(s) => setStatus(r.resource.id, s)} />)}</div></section>}
          {isCandidate && !active && !result && <p className="mt-6 text-sm text-gray-500">Complete your profile to get personalised recommendations. <Link className="underline" to="/candidate/setup">Set up profile</Link></p>}
          <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">{active ? `${list.length} result${list.length === 1 ? '' : 's'}` : 'All courses'}</h2>
            {list.length ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{list.map((r) => <ResourceCard key={r.id} resource={r} reasons={recMap.get(r.id)?.reasons} status={progress[r.id]?.status} onStatus={isCandidate ? (s) => setStatus(r.id, s) : undefined} />)}</div>
              : <div className="card text-center text-sm text-gray-500">No course matches these filters. We do not yet have a verified online course for every trade skill, so for tailoring, plumbing or similar, use the training centre finder.</div>}</section>
          {local.length > 0 && <section className="mt-10"><h2 className="mb-3 text-lg font-semibold">Courses from local trainers</h2><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{local.map((c) => <CourseCard key={c.id} course={c} />)}</div></section>}
        </>
      )}
    </div>
  );
}
