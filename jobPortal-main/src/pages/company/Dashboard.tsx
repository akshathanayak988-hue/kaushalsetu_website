import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, TrendingUp, Plus, Building2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader } from '@/components/Loader';
import type { Company, Job, Application, Row } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export default function CompanyDashboard() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState({ totalJobs: 0, openJobs: 0, totalApplicants: 0, hired: 0 });

  useEffect(() => {
    if (session?.user) fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchData() {
    setLoading(true);
    const userId = session!.user.id;

    const { data: companyData } = await supabase.from('companies').select('*').eq('owner_id', userId).maybeSingle();
    setCompany(companyData as Company | null);

    if (companyData) {
      const companyId = (companyData as Company).id;
      const [jobsRes, appsRes] = await Promise.all([
        supabase.from('jobs').select('*').eq('company_id', companyId).order('created_at', { ascending: false }),
        supabase.from('applications').select('*, job:jobs(*)').in('job_id', (await supabase.from('jobs').select('id').eq('company_id', companyId)).data?.map((j: Row) => j.id) || []),
      ]);
      setJobs((jobsRes.data as Job[]) || []);
      setApplications((appsRes.data as Application[]) || []);
      setStats({
        totalJobs: jobsRes.data?.length || 0,
        openJobs: jobsRes.data?.filter((j) => j.status === 'open').length || 0,
        totalApplicants: appsRes.data?.length || 0,
        hired: appsRes.data?.filter((a) => a.status === 'hired').length || 0,
      });
    }
    setLoading(false);
  }

  if (loading) return <Loader />;

  if (!company) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="card text-center">
          <Building2 className="mx-auto h-12 w-12 text-gray-300" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">No Company Profile</h2>
          <p className="mt-1 text-sm text-gray-500">Create your company profile to start posting jobs</p>
          <Link to="/company/profile" className="btn-primary mt-4">Create Company Profile</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{company.company_name}</h1>
          <p className="text-sm text-gray-500">{company.industry || 'Company Dashboard'}</p>
        </div>
        <Link to="/company/post-job" className="btn-primary">
          <Plus className="h-4 w-4" /> Post a Job
        </Link>
      </div>

      {!company.is_approved && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 dark:border-accent-800 dark:bg-accent-950">
          <AlertCircle className="h-5 w-5 text-accent-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-accent-700 dark:text-accent-400">Pending Approval</p>
            <p className="text-xs text-accent-600 dark:text-accent-500">Your company is awaiting admin approval. You can post jobs but they'll be visible once approved.</p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-8">
        <StatCard icon={Briefcase} label="Total Jobs" value={stats.totalJobs} color="primary" />
        <StatCard icon={Briefcase} label="Open Jobs" value={stats.openJobs} color="success" />
        <StatCard icon={Users} label="Applicants" value={stats.totalApplicants} color="accent" />
        <StatCard icon={TrendingUp} label="Hired" value={stats.hired} color="primary" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Jobs */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Recent Jobs</h2>
            <Link to="/company/manage-jobs" className="text-sm text-primary-600 hover:underline">Manage all</Link>
          </div>
          {jobs.length > 0 ? (
            <div className="space-y-3">
              {jobs.slice(0, 5).map((job) => (
                <div key={job.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{job.title}</p>
                    <p className="text-xs text-gray-500">{job.city} • {job.job_type}</p>
                  </div>
                  <span className={`badge ${job.status === 'open' ? 'bg-success-100 text-success-700' : job.status === 'draft' ? 'bg-gray-100 text-gray-600' : 'bg-error-100 text-error-700'}`}>
                    {job.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Briefcase className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">No jobs posted yet</p>
              <Link to="/company/post-job" className="btn-secondary mt-3 text-xs">Post your first job</Link>
            </div>
          )}
        </div>

        {/* Recent Applications */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Recent Applications</h2>
            <Link to="/company/applicants" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          {applications.length > 0 ? (
            <div className="space-y-3">
              {applications.slice(0, 5).map((app) => (
                <div key={app.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{app.job?.title}</p>
                    <p className="text-xs text-gray-500">{formatDate(app.applied_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {app.match_score > 0 && <span className="badge bg-primary-50 text-primary-700 text-[10px]">{app.match_score}%</span>}
                    <span className={`badge capitalize ${app.status === 'hired' ? 'bg-success-100 text-success-700' : app.status === 'rejected' ? 'bg-error-100 text-error-700' : 'bg-gray-100 text-gray-600'}`}>
                      {app.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">No applications yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: LucideIcon; label: string; value: number; color: string }) {
  const colorMap: Record<string, string> = {
    primary: 'bg-primary-50 text-primary-600 dark:bg-primary-950',
    success: 'bg-success-50 text-success-600 dark:bg-success-950',
    accent: 'bg-accent-50 text-accent-600 dark:bg-accent-950',
  };
  return (
    <div className="card flex items-center gap-3 py-4">
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${colorMap[color]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  );
}
