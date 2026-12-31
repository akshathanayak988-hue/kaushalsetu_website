import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useCandidate } from '@/hooks/useCandidate';
import JobCard from '@/components/JobCard';
import { GridSkeleton } from '@/components/Loader';
import { matchJob } from '@/lib/matching';
import { isExpired } from '@/lib/jobFilters';
import type { Job } from '@/lib/types';

/** Top job matches for the signed-in candidate, using the documented matching algorithm. */
export default function Recommendations() {
  const { data, loading } = useCandidate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jl, setJl] = useState(true);
  useEffect(() => { supabase.from('jobs').select('*, company:companies(*)').eq('status', 'open').order('created_at', { ascending: false }).limit(1000).then(({ data: d }) => { setJobs((d as Job[]) ?? []); setJl(false); }); }, []);
  const ranked = useMemo(() => jobs.filter((j) => !isExpired(j)).map((job) => ({ job, match: matchJob(job, data) })).filter((r) => r.match.score !== null).sort((a, b) => b.match.score! - a.match.score!).slice(0, 12), [jobs, data]);
  if (loading || jl) return <div className="mx-auto max-w-7xl px-4 py-8"><GridSkeleton /></div>;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Top matches for you</h1>
      <p className="mt-1 text-sm text-gray-500">Scored from your skills, location, interests, education, experience, certificates and languages. Open a job to see exactly how its score was worked out.</p>
      {ranked.length ? <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{ranked.map(({ job, match }) => <JobCard key={job.id} job={job} match={match} />)}</div>
        : <div className="card mt-6 text-center text-sm text-gray-500">{jobs.length ? 'No listing has enough information to score against your profile yet. Add skills and a location to your profile.' : 'There are no live job listings to match right now.'} <Link className="underline" to="/jobs">Browse jobs</Link></div>}
    </div>
  );
}
