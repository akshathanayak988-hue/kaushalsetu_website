import { safeUrl, filterTerm } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Globe, Briefcase } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GridSkeleton } from '@/components/Loader';
import type { Company } from '@/lib/types';

export default function Companies() {
  const [companies, setCompanies] = useState<(Company & { job_count?: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchCompanies();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function fetchCompanies() {
    setLoading(true);
    let query = supabase.from('companies').select('*').eq('is_approved', true).order('created_at', { ascending: false });
    if (search) query = query.ilike('company_name', `%${filterTerm(search)}%`);
    const { data } = await query;
    const companiesData = (data as Company[]) || [];

    // Get job counts per company
    const withJobCounts = await Promise.all(
      companiesData.map(async (company) => {
        const { count } = await supabase
          .from('jobs')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .eq('status', 'open');
        return { ...company, job_count: count || 0 };
      })
    );
    setCompanies(withJobCounts);
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Hiring Companies</h1>
        <p className="mt-1 text-sm text-gray-500">{companies.length} companies hiring</p>
      </div>

      <div className="mb-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search companies..."
          className="input-field"
        />
      </div>

      {loading ? (
        <GridSkeleton count={6} />
      ) : companies.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => (
            <Link key={company.id} to={`/companies/${company.id}`} className="card group block animate-fade-in">
              <div className="flex items-start gap-3">
                {company.logo_url ? (
                  <img loading="lazy" src={safeUrl(company.logo_url) ?? ""} alt={company.company_name} className="h-12 w-12 rounded-lg flex-shrink-0" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100 text-primary-600 flex-shrink-0">
                    <Building2 className="h-6 w-6" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 dark:text-white group-hover:text-primary-600 transition-colors line-clamp-1">
                    {company.company_name}
                  </h3>
                  {company.industry && <p className="text-sm text-gray-500">{company.industry}</p>}
                </div>
              </div>
              {company.description && (
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{company.description}</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                {company.city && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {company.city}</span>}
                {company.website && <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> Website</span>}
                <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {company.job_count} open jobs</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <p className="text-lg text-gray-500">No companies found</p>
        </div>
      )}
    </div>
  );
}
