import { safeUrl } from '@/lib/safe';
import WhatsAppShare from '@/components/WhatsAppShare';
import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { MapPin, Briefcase, IndianRupee, Clock, Calendar, Users, ArrowLeft, Building2, CheckCircle, AlertCircle, ExternalLink, ShieldAlert, ShieldCheck, Phone, Mail } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLang } from '@/context/LanguageContext';
import { formatDate } from '@/lib/utils';
import { matchJob } from '@/lib/matching';
import { formatJobSalary, freshness } from '@/lib/jobFilters';
import { enrichJob } from '@/lib/matching';
import { loadCandidate, type CandidateData } from '@/lib/profile';
import { getOccupeeJob, isFeedJobId } from '@/lib/occupee';
import { sourceHost } from '@/lib/safe';
import { SOURCE_LABEL } from '@/components/JobCard';
import { CATEGORY_LABEL } from '../../../supabase/functions/_shared/taxonomy';
import Modal from '@/components/Modal';
import { Loader } from '@/components/Loader';
import type { Job, CandidateProfile, Row } from '@/lib/types';

export default function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const { showToast } = useToast();
  const { tx } = useLang();
  const [job, setJob] = useState<Job | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [coverNote, setCoverNote] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [applying, setApplying] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  const [cand, setCand] = useState<CandidateData | null>(null);

  useEffect(() => {
    if (id) fetchJob();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function fetchJob() {
    setLoading(true);
    // Occupee jobs live in the outside feed, not in our database.
    const feed = isFeedJobId(id);
    const data = feed ? await getOccupeeJob(id!) : (await supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .eq('id', id!)
      .maybeSingle()).data;

    if (data) {
      setJob(data as Job);
      if (session?.user && profile?.role === 'candidate') {
        const { data: cp } = await supabase
          .from('candidate_profiles')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        setCandidateProfile(cp as CandidateProfile | null);
        setCand((await loadCandidate(session.user.id, session.user.email ?? '')).data);
        if (!feed) {
          const { data: existingApp } = await supabase
            .from('applications')
            .select('id')
            .eq('job_id', id!)
            .eq('candidate_id', session.user.id)
            .maybeSingle();
          setHasApplied(!!existingApp);
        }
      }
    }
    setLoading(false);
  }

  async function handleApply() {
    if (!session?.user || profile?.role !== 'candidate') {
      showToast(tx("Please login as a candidate to apply"), 'warning');
      navigate('/login');
      return;
    }
    setApplying(true);
    const score = cand ? matchJob(job!, cand).score ?? 0 : 0;

    const { error } = await supabase.from('applications').insert({
      job_id: job!.id,
      candidate_id: session.user.id,
      cover_note: coverNote,
      resume_url: resumeUrl || candidateProfile?.resume_url || null,
      match_score: score,
    });

    if (error) {
      showToast(error.message, 'error');
    } else {
      showToast(tx("Application submitted successfully!"), 'success');
      setHasApplied(true);
      setShowApplyModal(false);
      setCoverNote('');
    }
    setApplying(false);
  }

  if (loading) return <Loader />;
  if (!job) {
    return (
      <div className="text-center py-20">
        <p className="text-lg text-gray-500">{tx("Job not found")}</p>
        <Link to="/jobs" className="btn-primary mt-4">{tx("Back to Jobs")}</Link>
      </div>
    );
  }

  const company = (job as Row).company;
  const e = enrichJob(job);
  const fresh = freshness(job);
  const match = cand ? matchJob(job, cand) : null;
  const external = job.source !== 'employer';
  const applyLink = safeUrl(job.apply_url) || safeUrl(job.source_url);
  const where = job.location_text || [job.city, job.district].filter(Boolean).join(', ');
  const companyName = job.company_name || company?.company_name || 'Employer not named by the source';
  const checked = job.last_verified_at ?? job.posted_at ?? job.created_at;
  const matchColor = (s: number) => (s >= 70 ? 'bg-success-500' : s >= 40 ? 'bg-warning-500' : 'bg-gray-400');

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/jobs" className="mb-6 inline-flex items-center gap-1 text-sm text-gray-600 hover:text-primary-600">
        <ArrowLeft className="h-4 w-4" /> Back to Jobs
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{job.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
              {company && !job.company_name ? (
                <Link to={`/companies/${company.id}`} className="flex items-center gap-1 font-medium text-primary-600 hover:underline"><Building2 className="h-4 w-4" /> {company.company_name}</Link>
              ) : <span className="flex items-center gap-1 font-medium"><Building2 className="h-4 w-4" /> {companyName}</span>}
              {where && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {where}</span>}
              <span className="flex items-center gap-1 capitalize"><Briefcase className="h-4 w-4" /> {tx(job.job_type)}</span>
              <span className="flex items-center gap-1"><IndianRupee className="h-4 w-4" /> {tx(formatJobSalary(job))}</span>
            </div>

            <div className={`mt-4 flex items-start gap-2 rounded-lg p-3 text-sm ${fresh.level === 'stale' ? 'bg-warning-50 text-warning-800' : 'bg-gray-50 text-gray-600 dark:bg-gray-800/60 dark:text-gray-300'}`}>
              {fresh.level === 'stale' ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />}
              <p><span className="font-medium">{job.source === 'admin' && job.apply_url && sourceHost(job) ? `${tx('Source')}: ${sourceHost(job)}` : tx(SOURCE_LABEL[job.source] ?? job.source)}.</span> {tx(fresh.label)}. {tx("Last checked")} {formatDate(checked)}.
                {external && ` ${tx('Details come from the source and may have changed. Confirm with the employer before you travel or pay anything.')}`}</p>
            </div>

            {cand && match && (
              <div className="mt-4">
                {match.score === null ? (
                  <p className="text-sm text-gray-500">{tx("No match score: there is not enough information on this listing or in your profile to compute one fairly.")}</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2"><span className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx("Your match")}</span><span className="badge bg-gray-100 text-gray-700">{match.score}%</span></div>
                    <div className="mt-2 h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700"><div className={`h-2 rounded-full ${matchColor(match.score)}`} style={{ width: `${match.score}%` }} /></div>
                    <details className="mt-2 text-sm"><summary className="cursor-pointer text-primary-700 dark:text-accent-400">{tx("How this was calculated")}</summary>
                      <ul className="mt-2 space-y-1 text-gray-600 dark:text-gray-300">{match.components.map((c) => <li key={c.key}><span className="font-medium">{c.label}</span> ({Math.round(c.value * 100)}% of {c.weight} points): {c.detail}</li>)}</ul>
                      {match.skipped.length > 0 && <p className="mt-2 text-xs text-gray-500">Not counted: {match.skipped.map((x) => `${x.label} (${x.reason})`).join('; ')}</p>}</details>
                  </>
                )}
              </div>
            )}

            <div className="mt-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{tx("Job description")}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600 dark:text-gray-400">{job.description}</p>
              {job.description_is_summary && <p className="mt-2 text-sm text-gray-500">This is a short summary supplied by the source. {applyLink && <a className="font-medium text-primary-700 underline dark:text-accent-400" href={applyLink} target="_blank" rel="noopener noreferrer">Read the full description at the source</a>}.</p>}
            </div>

            {e.skills.length > 0 && (
              <div className="mt-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{tx("Skills")}</h2>
                <div className="mt-2 flex flex-wrap gap-2">{e.skills.map((skill) => <span key={skill} className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">{skill}</span>)}</div>
                {!job.required_skills?.length && <p className="mt-1 text-xs text-gray-500">Detected from the title and description by keyword matching.</p>}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">{tx("Job overview")}</h3>
            <dl className="space-y-3 text-sm">
              {!external && <div className="flex items-center justify-between"><dt className="flex items-center gap-1 text-gray-500"><Users className="h-4 w-4" /> {tx("Vacancies")}</dt><dd className="font-medium">{job.vacancies}</dd></div>}
              <div className="flex items-center justify-between"><dt className="flex items-center gap-1 text-gray-500"><Clock className="h-4 w-4" /> {tx("Experience")}</dt><dd className="font-medium">{e.experience === null || e.experience === undefined ? tx("Not stated") : e.experience > 0 ? `${e.experience} ${tx("year(s)")}` : tx("Fresher OK")}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="text-gray-500">{tx("Education")}</dt><dd className="text-right font-medium">{e.education ? tx(e.education) : tx("Not stated")}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="text-gray-500">{tx("Category")}</dt><dd className="text-right font-medium">{tx(CATEGORY_LABEL[e.category] ?? e.category)}</dd></div>
              {job.deadline && <div className="flex items-center justify-between"><dt className="flex items-center gap-1 text-gray-500"><Calendar className="h-4 w-4" /> {tx("Deadline")}</dt><dd className="font-medium">{formatDate(job.deadline)}</dd></div>}
              {job.posted_at && <div className="flex items-center justify-between"><dt className="text-gray-500">{tx("Posted")}</dt><dd className="font-medium">{formatDate(job.posted_at)}</dd></div>}
            </dl>

            {(job.contact_phone || job.contact_email) && (
              <div className="mt-4 space-y-1 border-t border-gray-100 pt-4 text-sm dark:border-gray-700">
                <p className="text-xs text-gray-500">{tx("Contact (supplied by the employer or checked by our staff)")}</p>
                {job.contact_phone && <a className="flex items-center gap-2 text-primary-700 hover:underline dark:text-accent-400" href={`tel:${job.contact_phone}`}><Phone className="h-4 w-4" /> {job.contact_phone}</a>}
                {job.contact_email && <a className="flex items-center gap-2 text-primary-700 hover:underline dark:text-accent-400" href={`mailto:${job.contact_email}`}><Mail className="h-4 w-4" /> {job.contact_email}</a>}
              </div>
            )}

            <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-700">
              {external ? (
                applyLink ? (
                  <a href={applyLink} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">{job.source === 'admin' && sourceHost({ apply_url: job.apply_url }) ? `${tx('Apply at')} ${sourceHost({ apply_url: job.apply_url })}` : tx("Apply at the source")} <ExternalLink className="h-4 w-4" /></a>
                ) : <p className="text-sm text-gray-500">{tx("Use the contact details above to apply.")}</p>
              ) : hasApplied ? (
                <div className="flex items-center justify-center gap-2 rounded-lg bg-success-50 py-3 text-sm font-medium text-success-700 dark:bg-success-950 dark:text-success-400"><CheckCircle className="h-5 w-5" /> {tx("Applied")}</div>
              ) : (
                <button onClick={() => setShowApplyModal(true)} className="btn-primary w-full">{tx("Apply now")}</button>
              )}
              <WhatsAppShare job={{ id: job.id, title: job.title, company_name: job.company_name || company?.company_name || null, city: job.city }} />
              {external && job.source === 'admin' && job.apply_url && <p className="mt-2 text-center text-xs text-gray-500">{tx('Applications are made on the source website, not on KaushalSetu.')}</p>}
              {external && job.source === 'occupee' && <p className="mt-2 text-center text-xs text-gray-500">Applications are made on the Occupee listing page, not on KaushalSetu.</p>}
            </div>
          </div>

          {company && !job.company_name && (
            <div className="card">
              <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">{tx("About the company")}</h3>
              {company.logo_url && <img loading="lazy" src={safeUrl(company.logo_url) ?? ""} alt={company.company_name} className="mb-2 h-12 w-12 rounded-lg" />}
              <p className="text-sm font-medium text-gray-900 dark:text-white">{company.company_name}</p>
              {company.industry && <p className="text-xs text-gray-500">{company.industry}</p>}
              {company.description && <p className="mt-2 line-clamp-3 text-xs text-gray-500">{company.description}</p>}
              <Link to={`/companies/${company.id}`} className="mt-3 inline-block text-sm font-medium text-primary-600 hover:underline">{tx("View company profile")}</Link>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={showApplyModal} onClose={() => setShowApplyModal(false)} title={tx("Apply for this Job")}>
        <div className="space-y-4">
          {match?.score != null && (
            <div className="rounded-lg bg-primary-50 p-3 dark:bg-primary-950">
              <p className="text-sm font-medium text-primary-700 dark:text-primary-300">Your match: {match.score}%</p>
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx("Resume URL (optional)")}</label>
            <input
              type="url"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
              placeholder="https://..."
              className="input-field mt-1"
            />
            <p className="text-xs text-gray-400 mt-1">{tx("Leave empty to use your profile resume")}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{tx("Cover Note (optional)")}</label>
            <textarea
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              rows={4}
              placeholder={tx("Tell the employer why you're a good fit...")}
              className="input-field mt-1 resize-none"
            />
          </div>
          <div className="flex items-start gap-2 text-xs text-gray-500">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <p>{tx("By applying, your profile details and match score will be shared with the employer.")}</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setShowApplyModal(false)} className="btn-secondary flex-1">{tx("Cancel")}</button>
            <button onClick={handleApply} disabled={applying} className="btn-primary flex-1">
              {applying ? tx("Applying...") : tx("Submit Application")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
