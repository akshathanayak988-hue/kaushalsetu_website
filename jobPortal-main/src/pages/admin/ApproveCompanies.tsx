import { safeUrl } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, Building2, Globe, MapPin } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import { formatDate } from '@/lib/utils';
import type { Company } from '@/lib/types';

export default function ApproveCompanies() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [gst, setGst] = useState<Record<string, string | null>>({});
  const [filter, setFilter] = useState<'pending' | 'approved' | 'all'>('pending');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchCompanies(); }, [filter]);

  async function fetchCompanies() {
    setLoading(true);
    let query = supabase.from('companies').select('*').order('created_at', { ascending: false });
    if (filter === 'pending') query = query.eq('is_approved', false);
    else if (filter === 'approved') query = query.eq('is_approved', true);
    const { data } = await query;
    const list = (data as Company[]) || [];
    setCompanies(list);
    if (list.length) {
      const { data: priv } = await supabase.from('company_private').select('company_id,gst_number').in('company_id', list.map((c) => c.id));
      setGst(Object.fromEntries(((priv as { company_id: string; gst_number: string | null }[]) ?? []).map((x) => [x.company_id, x.gst_number])));
    }
    setLoading(false);
  }

  async function approve(company: Company) {
    const { error } = await supabase.from('companies').update({ is_approved: true }).eq('id', company.id);
    if (error) showToast(error.message, 'error');
    else { showToast(`${company.company_name} approved`, 'success'); fetchCompanies(); }
  }

  async function reject(company: Company) {
    if (!confirm(`Reject ${company.company_name}? This will not delete the company but will keep them unapproved.`)) return;
    const { error } = await supabase.from('companies').update({ is_approved: false }).eq('id', company.id);
    if (error) showToast(error.message, 'error');
    else { showToast(`${company.company_name} rejected`, 'success'); fetchCompanies(); }
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Company Approvals</h1>

      <div className="mb-6 flex gap-2">
        {[
          { key: 'pending' as const, label: 'Pending' },
          { key: 'approved' as const, label: 'Approved' },
          { key: 'all' as const, label: 'All' },
        ].map((tab) => (
          <button key={tab.key} onClick={() => setFilter(tab.key)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === tab.key ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {companies.length > 0 ? (
        <div className="space-y-4">
          {companies.map((company) => (
            <div key={company.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {company.logo_url ? (
                    <img loading="lazy" src={safeUrl(company.logo_url) ?? ""} alt={company.company_name} className="h-12 w-12 rounded-lg flex-shrink-0" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100 text-primary-600 flex-shrink-0"><Building2 className="h-6 w-6" /></div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-gray-900 dark:text-white">{company.company_name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      {company.industry && <span>{company.industry}</span>}
                      {company.size && <span>• {company.size}</span>}
                      {company.city && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {company.city}</span>}
                      {company.website && <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> Website</span>}
                    </div>
                    {company.description && <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{company.description}</p>}
                    {gst[company.id] && <p className="mt-1 text-xs text-gray-400">GST: {gst[company.id]}</p>}
                    <p className="mt-1 text-xs text-gray-400">Registered: {formatDate(company.created_at)}</p>
                  </div>
                </div>
                <span className={`badge flex-shrink-0 ${company.is_approved ? 'bg-success-100 text-success-700' : 'bg-accent-100 text-accent-700'}`}>
                  {company.is_approved ? 'Approved' : 'Pending'}
                </span>
              </div>
              <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3 dark:border-gray-700">
                {!company.is_approved ? (
                  <>
                    <button onClick={() => approve(company)} className="btn-primary text-xs px-3 py-1.5"><CheckCircle className="h-3.5 w-3.5" /> Approve</button>
                    <button onClick={() => reject(company)} className="btn-secondary text-xs px-3 py-1.5 text-error-600"><XCircle className="h-3.5 w-3.5" /> Reject</button>
                  </>
                ) : (
                  <button onClick={() => reject(company)} className="btn-secondary text-xs px-3 py-1.5 text-error-600"><XCircle className="h-3.5 w-3.5" /> Revoke</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <Building2 className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">{filter === 'pending' ? 'No pending companies' : 'No companies found'}</p>
        </div>
      )}
    </div>
  );
}
