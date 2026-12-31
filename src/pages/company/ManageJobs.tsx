import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Eye, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import type { Job, Row } from '@/lib/types';
import { formatDate, formatSalary } from '@/lib/utils';

export default function ManageJobs() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<(Job & { applicant_count?: number })[]>([]);

  useEffect(() => {
    if (session?.user) fetchJobs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchJobs() {
    setLoading(true);
    const { data: company } = await supabase.from('companies').select('id').eq('owner_id', session!.user.id).maybeSingle();
    if (!company) { setLoading(false); return; }

    const { data: jobsData } = await supabase.from('jobs').select('*').eq('company_id', (company as Row).id).order('created_at', { ascending: false });
    const jobs = (jobsData as Job[]) || [];

    const withCounts = await Promise.all(
      jobs.map(async (job) => {
        const { count } = await supabase.from('applications').select('id', { count: 'exact', head: true }).eq('job_id', job.id);
        return { ...job, applicant_count: count || 0 };
      })
    );
    setJobs(withCounts);
    setLoading(false);
  }

  async function handleDelete(jobId: string) {
    if (!confirm('Are you sure you want to delete this job? This action cannot be undone.')) return;
    const { error } = await supabase.from('jobs').delete().eq('id', jobId);
    if (error) showToast(error.message, 'error');
    else { showToast('Job deleted', 'success'); fetchJobs(); }
  }

  async function toggleStatus(job: Job) {
    const newStatus = job.status === 'open' ? 'closed' : 'open';
    const { error } = await supabase.from('jobs').update({ status: newStatus }).eq('id', job.id);
    if (error) showToast(error.message, 'error');
    else { showToast(`Job ${newStatus}`, 'success'); fetchJobs(); }
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manage Jobs</h1>
        <Link to="/company/post-job" className="btn-primary"><Plus className="h-4 w-4" /> Post Job</Link>
      </div>

      {jobs.length > 0 ? (
        <div className="space-y-4">
          {jobs.map((job) => (
            <div key={job.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <Link to={`/jobs/${job.id}`} className="text-base font-semibold text-gray-900 dark:text-white hover:text-primary-600">{job.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span>{job.city || 'Remote'}</span>
                    <span>•</span>
                    <span className="capitalize">{job.job_type}</span>
                    <span>•</span>
                    <span>{formatSalary(job.salary_min, job.salary_max)}</span>
                    {job.deadline && <><span>•</span><span>Deadline: {formatDate(job.deadline)}</span></>}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <span className={`badge ${job.status === 'open' ? 'bg-success-100 text-success-700' : job.status === 'draft' ? 'bg-gray-100 text-gray-600' : 'bg-error-100 text-error-700'}`}>{job.status}</span>
                    <span className="flex items-center gap-1 text-xs text-gray-500"><Users className="h-3.5 w-3.5" /> {job.applicant_count} applicants</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 flex-shrink-0">
                  <Link to={`/company/applicants?job=${job.id}`} className="btn-secondary text-xs px-3 py-1.5">
                    <Users className="h-3.5 w-3.5" /> View Applicants
                  </Link>
                  <div className="flex gap-2">
                    <button onClick={() => navigate(`/company/post-job/${job.id}`)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700" title="Edit">
                      <Edit className="h-4 w-4" />
                    </button>
                    <button onClick={() => toggleStatus(job)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700" title={job.status === 'open' ? 'Close' : 'Open'}>
                      <Eye className="h-4 w-4" />
                    </button>
                    <button onClick={() => handleDelete(job.id)} className="rounded-lg p-2 text-error-600 hover:bg-error-50 dark:hover:bg-error-950" title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <p className="text-lg text-gray-500">No jobs posted yet</p>
          <Link to="/company/post-job" className="btn-primary mt-4">Post your first job</Link>
        </div>
      )}
    </div>
  );
}
