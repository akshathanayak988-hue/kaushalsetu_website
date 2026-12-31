import { useLang } from '@/context/LanguageContext';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import JobCard from '@/components/JobCard';
import { Loader } from '@/components/Loader';
import type { Job, Row } from '@/lib/types';

export default function SavedJobs() {
  const { tx } = useLang();
  const { session } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (session?.user) fetchSavedJobs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchSavedJobs() {
    setLoading(true);
    const { data } = await supabase
      .from('saved_jobs')
      .select('job:jobs(*, company:companies(*))')
      .eq('user_id', session!.user.id)
      .order('created_at', { ascending: false });
    const savedJobs = (data || []).map((item: Row) => item.job) as Job[];
    setJobs(savedJobs);
    setLoading(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{tx('Saved Jobs')}</h1>
      {jobs.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
      ) : (
        <div className="text-center py-20">
          <Bookmark className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">{tx('No saved jobs yet')}</p>
          <Link to="/jobs" className="btn-primary mt-4">{tx('Browse Jobs')}</Link>
        </div>
      )}
    </div>
  );
}
