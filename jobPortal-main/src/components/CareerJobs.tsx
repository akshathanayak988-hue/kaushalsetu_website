import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { careerJobs } from '@/lib/careerJobs';
import type { CandidateData } from '@/lib/profile';
import type { Job } from '@/lib/types';

export default function CareerJobs({ jobs, data }: { jobs: Job[]; data: CandidateData }) {
  const { tx } = useLang();
  const list = useMemo(() => careerJobs(jobs, data), [jobs, data]);
  return (
    <section className="card">
      <h2 className="mb-1 flex items-center gap-2 font-semibold"><Briefcase className="h-5 w-5 text-primary-600" /> {tx('Best real jobs for you')}</h2>
      <p className="mb-3 text-sm text-gray-500">{tx('Non-IT jobs first, then Moodbidri, Mangaluru, Udupi and Karkala.')}</p>
      {list.length === 0 && <p className="text-sm text-gray-500">{tx('There are no open jobs right now.')}</p>}
      <ul className="space-y-3">{list.map(({ job, town, match, have, missing, education }) => {
        return (
          <li key={job.id} className="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
            <div className="flex items-start justify-between gap-2">
              <Link to={`/jobs/${job.id}`}><span className="font-medium text-primary-700 underline dark:text-accent-400">{job.title}</span></Link>
              {match.score !== null && <span className="badge shrink-0 bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400">{tx(`${match.score}% match`)}</span>}
            </div>
            <p className="text-sm text-gray-500">{[job.company_name, town ?? job.city].filter(Boolean).join(' · ')}</p>
            {have.length > 0 && <p className="mt-1 text-sm">✓ {tx('Your matching skills')}: {have.join(', ')}</p>}
            {missing.length > 0 && <p className="text-sm">+ {tx('Skills to learn for this job')}: {missing.join(', ')}</p>}
            {have.length + missing.length === 0 && <p className="mt-1 text-sm text-gray-500">{tx('The listing does not name specific skills.')}</p>}
            {education && <p className="text-sm text-gray-500">{tx('Education asked')}: {tx(education)}</p>}
          </li>
        );
      })}</ul>
    </section>
  );
}
