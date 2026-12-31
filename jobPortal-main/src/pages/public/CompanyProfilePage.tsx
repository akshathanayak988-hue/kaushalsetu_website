import { safeUrl } from '@/lib/safe';
import { useParams, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Building2, MapPin, Globe, ArrowLeft, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import JobCard from '@/components/JobCard';
import { Loader } from '@/components/Loader';
import type { Company, Job } from '@/lib/types';

export default function CompanyProfile() {
  const { id } = useParams();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) fetchCompany();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function fetchCompany() {
    setLoading(true);
    const { data: companyData } = await supabase.from('companies').select('*').eq('id', id!).maybeSingle();
    setCompany(companyData as Company | null);

    const { data: jobsData } = await supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .eq('company_id', id!)
      .eq('status', 'open')
      .order('created_at', { ascending: false });
    setJobs((jobsData as Job[]) || []);
    setLoading(false);
  }

  if (loading) return <Loader />;
  if (!company) {
    return (
      <div className="text-center py-20">
        <p className="text-lg text-gray-500">Company not found</p>
        <Link to="/companies" className="btn-primary mt-4">Back to Companies</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/companies" className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-primary-600 mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Companies
      </Link>

      <div className="card">
        <div className="flex items-start gap-4">
          {company.logo_url ? (
            <img loading="lazy" src={safeUrl(company.logo_url) ?? ""} alt={company.company_name} className="h-16 w-16 rounded-xl" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary-100 text-primary-600">
              <Building2 className="h-8 w-8" />
            </div>
          )}
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{company.company_name}</h1>
            {company.industry && <p className="text-sm text-gray-500">{company.industry}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
              {company.city && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {company.city}, {company.state}</span>}
              {safeUrl(company.website) && <a href={safeUrl(company.website)!} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary-600 hover:underline"><Globe className="h-4 w-4" /> Website</a>}
              {company.size && <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {company.size}</span>}
            </div>
          </div>
        </div>
        {company.description && (
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">{company.description}</p>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Open Positions ({jobs.length})</h2>
        {jobs.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <p className="text-center text-gray-500 py-12">No open positions at this time.</p>
        )}
      </div>
    </div>
  );
}
