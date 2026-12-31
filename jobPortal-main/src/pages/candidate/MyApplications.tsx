import { useLang } from '@/context/LanguageContext';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Clock, CheckCircle, XCircle, TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader } from '@/components/Loader';
import { timeAgo } from '@/lib/utils';
import type { Application, Row } from '@/lib/types';
import type { LucideIcon } from 'lucide-react';

export default function MyApplications() {
  const { tx } = useLang();
  const { session } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (session?.user) fetchApplications();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchApplications() {
    setLoading(true);
    const { data } = await supabase
      .from('applications')
      .select('*, job:jobs(*, company:companies(*))')
      .eq('candidate_id', session!.user.id)
      .order('applied_at', { ascending: false });
    setApplications((data as Application[]) || []);
    setLoading(false);
  }

  const filtered = filter === 'all' ? applications : applications.filter((a) => a.status === filter);
  const statusCounts = {
    all: applications.length,
    applied: applications.filter((a) => a.status === 'applied').length,
    shortlisted: applications.filter((a) => a.status === 'shortlisted').length,
    interview: applications.filter((a) => a.status === 'interview').length,
    hired: applications.filter((a) => a.status === 'hired').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
  };

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{tx('My Applications')}</h1>

      {/* Filter tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All', count: statusCounts.all },
          { key: 'applied', label: 'Applied', count: statusCounts.applied },
          { key: 'shortlisted', label: 'Shortlisted', count: statusCounts.shortlisted },
          { key: 'interview', label: 'Interview', count: statusCounts.interview },
          { key: 'hired', label: 'Hired', count: statusCounts.hired },
          { key: 'rejected', label: 'Rejected', count: statusCounts.rejected },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === tab.key ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
            }`}
          >
            {tx(tab.label)} ({tab.count})
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((app) => (
            <div key={app.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <Link to={`/jobs/${app.job_id}`} className="text-base font-semibold text-gray-900 dark:text-white hover:text-primary-600">
                    {app.job?.title || 'Job'}
                  </Link>
                  <p className="text-sm text-gray-500 mt-0.5">{(app.job as Row)?.company?.company_name}</p>
                  <p className="text-xs text-gray-400 mt-1">Applied {timeAgo(app.applied_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={app.status} />
                  {app.match_score > 0 && (
                    <span className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                      {app.match_score}% match
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <Briefcase className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">{tx('No applications found')}</p>
          <Link to="/jobs" className="btn-primary mt-4">{tx('Browse Jobs')}</Link>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const { tx } = useLang();
  const map: Record<string, { class: string; icon: LucideIcon }> = {
    applied: { class: 'bg-gray-100 text-gray-600', icon: Clock },
    shortlisted: { class: 'bg-primary-50 text-primary-700', icon: TrendingUp },
    interview: { class: 'bg-accent-100 text-accent-700', icon: Clock },
    hired: { class: 'bg-success-100 text-success-700', icon: CheckCircle },
    rejected: { class: 'bg-error-100 text-error-700', icon: XCircle },
  };
  const { class: cls, icon: Icon } = map[status] || map.applied;
  return <span className={`badge ${cls} capitalize`}><Icon className="h-3 w-3 mr-1" /> {tx(status)}</span>;
}
