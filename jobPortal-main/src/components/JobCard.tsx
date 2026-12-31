import { Link } from 'react-router-dom';
import { MapPin, Briefcase, Clock, Bookmark, BookmarkCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Job } from '@/lib/types';
import { useSaveJob } from '@/hooks/useSaveJob';
import { useAuth } from '@/context/AuthContext';
import { useLang } from '@/context/LanguageContext';
import { enrichJob, type MatchResult } from '@/lib/matching';
import { isFeedJobId } from '@/lib/occupee';
import WhatsAppShare from '@/components/WhatsAppShare';
import { formatJobSalary, freshness } from '@/lib/jobFilters';
import { sourceHost } from '@/lib/safe';
import { CATEGORY_LABEL } from '../../supabase/functions/_shared/taxonomy';

export const SOURCE_LABEL: Record<string, string> = { employer: 'Posted by employer', admin: 'Added by KaushalSetu staff', occupee: 'Via Occupee' };

export function MatchBadge({ match }: { match?: MatchResult }) {
  const { tx } = useLang();
  if (!match) return null;
  if (match.score === null) return <span className="badge bg-gray-100 text-gray-500" title={tx('Not enough profile or job information to compute a fair score')}>{tx('No match score')}</span>;
  const s = match.score;
  return <span className={`badge ${s >= 70 ? 'bg-success-100 text-success-700' : s >= 40 ? 'bg-warning-100 text-warning-700' : 'bg-gray-100 text-gray-600'}`}>{tx(`${s}% match`)}</span>;
}

interface Props { job: Job; match?: MatchResult }

export default function JobCard({ job, match }: Props) {
  const { profile } = useAuth();
  const { tx } = useLang();
  const { isSaved, toggleSave } = useSaveJob(job.id);
  const company = job.company_name || job.company?.company_name || 'Employer not named';
  const e = enrichJob(job);
  const fresh = freshness(job);
  const where = job.location_text || [job.city, job.district].filter(Boolean).join(', ');
  const skills = e.skills.slice(0, 4);
  const local = /moodbidri|moodabidri|mudbidri/i.test(`${job.city ?? ''} ${job.location_text ?? ''}`);

  return (
    <div className={`card group ${local ? 'border-l-4 border-l-accent-500' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link to={`/jobs/${job.id}`}><h3 className="line-clamp-1 text-lg font-bold text-gray-900 transition-colors group-hover:text-accent-700 dark:text-white">{job.title}</h3></Link>
          <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">{company === 'Employer not named' ? tx('Employer not named') : company}</p>
        </div>
        <div className="flex items-center gap-2">
          <MatchBadge match={match} />
          <WhatsAppShare compact job={{ id: job.id, title: job.title, company_name: company === 'Employer not named' ? null : company, city: job.city }} />
          {profile?.role === 'candidate' && !isFeedJobId(job.id) && (
            <button onClick={toggleSave} aria-label={tx(isSaved ? 'Remove from saved jobs' : 'Save job')} className="text-gray-400 transition-colors hover:text-primary-600">
              {isSaved ? <BookmarkCheck className="h-5 w-5 text-primary-600" /> : <Bookmark className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1 text-base font-bold text-primary-800 dark:text-accent-400">{tx(formatJobSalary(job))}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500 dark:text-gray-400">
        {where && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {where}{local && <span className="ml-1 rounded bg-accent-100 px-1.5 py-0.5 font-semibold text-accent-800">{tx('Local')}</span>}</span>}
        <span className="flex items-center gap-1 capitalize"><Briefcase className="h-3.5 w-3.5" /> {tx(job.job_type)}</span>
        {e.experience !== null && e.experience !== undefined && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {e.experience > 0 ? `${e.experience} ${tx('yr exp')}` : tx('Fresher OK')}</span>}
      </div>

      {(skills.length > 0 || e.category !== 'other') && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {e.category !== 'other' && <span className="badge bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">{tx(CATEGORY_LABEL[e.category] ?? e.category)}</span>}
          {skills.map((s) => <span key={s} className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">{s}</span>)}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={`flex items-center gap-1 ${fresh.level === 'stale' ? 'text-warning-700' : 'text-gray-500'}`}>
          {fresh.level === 'stale' ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />} {tx(fresh.label)}
        </span>
        <span className="text-gray-400">{job.source === 'admin' && job.apply_url && sourceHost(job) ? `${tx('Source')}: ${sourceHost(job)}` : tx(SOURCE_LABEL[job.source] ?? job.source)}</span>
      </div>
    </div>
  );
}
