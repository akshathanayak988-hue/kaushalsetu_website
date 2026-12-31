import { safeUrl } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Users, TrendingUp, Download, CheckCircle, XCircle, Calendar } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import Modal from '@/components/Modal';
import type { Application, Job, Profile, CandidateProfile, Row } from '@/lib/types';
import { getInitials } from '@/lib/utils';

export default function Applicants() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const selectedJobId = searchParams.get('job');
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<(Application & { candidate?: Profile; candidateProfile?: CandidateProfile })[]>([]);
  const [activeJobId, setActiveJobId] = useState<string>(selectedJobId || 'all');
  const [selectedApp, setSelectedApp] = useState<(Application & { candidate?: Profile }) | null>(null);
  const [statusModal, setStatusModal] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (session?.user) fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchData() {
    setLoading(true);
    const { data: company } = await supabase.from('companies').select('id').eq('owner_id', session!.user.id).maybeSingle();
    if (!company) { setLoading(false); return; }

    const { data: jobsData } = await supabase.from('jobs').select('*').eq('company_id', (company as Row).id).order('created_at', { ascending: false });
    setJobs((jobsData as Job[]) || []);

    const jobIds = (jobsData as Job[])?.map((j) => j.id) || [];
    if (jobIds.length === 0) { setLoading(false); return; }

    const { data: appsData } = await supabase
      .from('applications')
      .select('*, job:jobs(*), candidate:profiles!applications_candidate_id_fkey(*)')
      .in('job_id', jobIds)
      .order('match_score', { ascending: false });

    const apps = (appsData as Row[]) || [];
    // Fetch candidate profiles
    const candidateIds = apps.map((a) => a.candidate_id);
    const { data: cpData } = await supabase.from('candidate_profiles').select('*').in('user_id', candidateIds);
    const cpMap = new Map((cpData || []).map((cp: Row) => [cp.user_id, cp]));

    const enriched = apps.map((a) => ({
      ...a,
      candidateProfile: cpMap.get(a.candidate_id) as CandidateProfile | undefined,
    }));
    setApplications(enriched as typeof applications);
    setLoading(false);
  }

  const filteredApps = activeJobId === 'all' ? applications : applications.filter((a) => a.job_id === activeJobId);

  async function updateStatus(app: Application, status: string) {
    setUpdating(true);
    const { error } = await supabase.from('applications').update({ status, updated_at: new Date().toISOString() }).eq('id', app.id);
    if (error) {
      showToast(error.message, 'error');
    } else {
      // Create notification for candidate
      await supabase.from('notifications').insert({
        user_id: app.candidate_id,
        title: 'Application Status Updated',
        message: `Your application for "${(app as Row).job?.title}" has been ${status}.`,
        type: 'application_status',
      });
      showToast(`Application ${status}`, 'success');
      fetchData();
    }
    setUpdating(false);
    setStatusModal(false);
    setNewStatus('');
    setStatusNote('');
    setInterviewDate('');
  }

  function openStatusModal(app: Application & { candidate?: Profile }, status: string) {
    setSelectedApp(app);
    setNewStatus(status);
    setStatusModal(true);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Applicants</h1>

      {/* Job filter */}
      <div className="mb-6 flex flex-wrap gap-2">
        <button
          onClick={() => setActiveJobId('all')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${activeJobId === 'all' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'}`}
        >
          All Jobs ({applications.length})
        </button>
        {jobs.map((job) => {
          const count = applications.filter((a) => a.job_id === job.id).length;
          return (
            <button
              key={job.id}
              onClick={() => setActiveJobId(job.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium truncate max-w-xs ${activeJobId === job.id ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'}`}
            >
              {job.title} ({count})
            </button>
          );
        })}
      </div>

      {filteredApps.length > 0 ? (
        <div className="space-y-3">
          {filteredApps.map((app) => (
            <div key={app.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
                    {getInitials(app.candidate?.name || 'U')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{app.candidate?.name}</p>
                    <p className="text-xs text-gray-500">{app.candidate?.city || 'Location not set'}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Applied for <Link to={`/jobs/${app.job_id}`} className="text-primary-600 hover:underline">{(app as Row).job?.title}</Link></p>
                    {app.candidateProfile?.skills && app.candidateProfile.skills.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {app.candidateProfile.skills.slice(0, 4).map((s) => <span key={s} className="badge bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 text-[10px]">{s}</span>)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  {app.match_score > 0 && (
                    <span className={`badge ${app.match_score >= 70 ? 'bg-success-100 text-success-700' : app.match_score >= 40 ? 'bg-warning-100 text-warning-700' : 'bg-gray-100 text-gray-600'}`}>
                      <TrendingUp className="h-3 w-3 mr-1" /> {app.match_score}%
                    </span>
                  )}
                  <span className={`badge capitalize ${app.status === 'hired' ? 'bg-success-100 text-success-700' : app.status === 'rejected' ? 'bg-error-100 text-error-700' : 'bg-gray-100 text-gray-600'}`}>
                    {app.status}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-gray-700">
                {app.candidateProfile?.resume_url && (
                  <a href={safeUrl(app.candidateProfile.resume_url) ?? "#"} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs px-3 py-1.5">
                    <Download className="h-3.5 w-3.5" /> Resume
                  </a>
                )}
                {app.status === 'applied' && (
                  <button onClick={() => openStatusModal(app, 'shortlisted')} className="btn-secondary text-xs px-3 py-1.5">
                    <CheckCircle className="h-3.5 w-3.5" /> Shortlist
                  </button>
                )}
                {app.status === 'shortlisted' && (
                  <button onClick={() => openStatusModal(app, 'interview')} className="btn-secondary text-xs px-3 py-1.5">
                    <Calendar className="h-3.5 w-3.5" /> Schedule Interview
                  </button>
                )}
                {app.status === 'interview' && (
                  <>
                    <button onClick={() => openStatusModal(app, 'hired')} className="btn-secondary text-xs px-3 py-1.5 text-success-700">
                      <CheckCircle className="h-3.5 w-3.5" /> Mark Hired
                    </button>
                  </>
                )}
                {app.status !== 'rejected' && app.status !== 'hired' && (
                  <button onClick={() => openStatusModal(app, 'rejected')} className="btn-secondary text-xs px-3 py-1.5 text-error-600">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <Users className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">No applications yet</p>
          <Link to="/company/manage-jobs" className="btn-secondary mt-4">Manage Jobs</Link>
        </div>
      )}

      <Modal isOpen={statusModal} onClose={() => setStatusModal(false)} title={`Update Status: ${newStatus}`}>
        <div className="space-y-4">
          {newStatus === 'interview' && (
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Interview Date & Time</label>
              <input type="datetime-local" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} className="input-field mt-1" />
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Note (optional)</label>
            <textarea rows={3} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Add a note for the candidate..." className="input-field mt-1 resize-none" />
          </div>
          <div className="flex gap-3">
            <button onClick={() => setStatusModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={() => selectedApp && updateStatus(selectedApp, newStatus)} disabled={updating} className="btn-primary flex-1">
              {updating ? 'Updating...' : 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
