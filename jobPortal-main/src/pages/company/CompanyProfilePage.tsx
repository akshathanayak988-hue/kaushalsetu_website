import { useEffect, useState } from 'react';
import { Save, Building2, Globe, MapPin, AlertCircle, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import type { Company } from '@/lib/types';

export default function CompanyProfilePage() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [company, setCompany] = useState<Company | null>(null);

  const [form, setForm] = useState({
    company_name: '',
    industry: '',
    size: '',
    website: '',
    logo_url: '',
    description: '',
    address: '',
    city: '',
    district: '',
    state: '',
    gst_number: '',
    webhook_url: '',
  });

  useEffect(() => {
    if (session?.user) fetchCompany();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchCompany() {
    setLoading(true);
    const { data } = await supabase.from('companies').select('*').eq('owner_id', session!.user.id).maybeSingle();
    const comp = data as Company | null;
    setCompany(comp);
    let pv = null as { gst_number: string | null; webhook_url: string | null } | null;
    if (comp) {
      const r = await supabase.from('company_private').select('gst_number,webhook_url').eq('company_id', comp.id).maybeSingle();
      pv = r.data as typeof pv;
    }
    if (comp) {
      setForm({
        company_name: comp.company_name || '',
        industry: comp.industry || '',
        size: comp.size || '',
        website: comp.website || '',
        logo_url: comp.logo_url || '',
        description: comp.description || '',
        address: comp.address || '',
        city: comp.city || '',
        district: comp.district || '',
        state: comp.state || '',
        gst_number: pv?.gst_number || '',
        webhook_url: pv?.webhook_url || '',
      });
    }
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { gst_number, webhook_url, ...publicFields } = form;
    const payload = { owner_id: session!.user.id, ...publicFields };
    // GST number and webhook address live in a private table that only this company and the admins can read.
    const savePrivate = (companyId: string) => supabase.from('company_private').upsert({
      company_id: companyId, gst_number: gst_number.trim() || null, webhook_url: webhook_url.trim() || null, updated_at: new Date().toISOString(),
    });

    if (company) {
      const { error } = await supabase.from('companies').update(payload).eq('id', company.id);
      const pe = error ? null : (await savePrivate(company.id)).error;
      if (error || pe) showToast((error ?? pe)!.message, 'error');
      else { showToast('Company profile updated', 'success'); fetchCompany(); }
    } else {
      const { data: created, error } = await supabase.from('companies').insert(payload).select('id').single();
      const pe = error || !created ? null : (await savePrivate(created.id)).error;
      if (error || pe) showToast((error ?? pe)!.message, 'error');
      else { showToast('Company profile created', 'success'); fetchCompany(); }
    }
    setSaving(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Company Profile</h1>

      {company && (
        <div className={`mb-6 flex items-center gap-3 rounded-xl border p-4 ${company.is_approved ? 'border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950' : 'border-accent-200 bg-accent-50 dark:border-accent-800 dark:bg-accent-950'}`}>
          {company.is_approved ? <CheckCircle className="h-5 w-5 text-success-600" /> : <AlertCircle className="h-5 w-5 text-accent-600" />}
          <div>
            <p className={`text-sm font-medium ${company.is_approved ? 'text-success-700 dark:text-success-400' : 'text-accent-700 dark:text-accent-400'}`}>
              {company.is_approved ? 'Approved' : 'Pending Approval'}
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {company.is_approved ? 'Your company is approved and visible to candidates.' : 'Your company is awaiting admin approval.'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card space-y-5">
        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Company Name *</label>
          <div className="relative mt-1">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="e.g., Tech Innovators Pvt Ltd" className="input-field pl-10" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Industry</label>
            <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="e.g., Manufacturing" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Company Size</label>
            <select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="input-field mt-1">
              <option value="">Select size</option>
              <option value="1-10">1-10 employees</option>
              <option value="11-50">11-50 employees</option>
              <option value="51-200">51-200 employees</option>
              <option value="201-500">201-500 employees</option>
              <option value="500+">500+ employees</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Website</label>
            <div className="relative mt-1">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." className="input-field pl-10" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">GST Number</label>
            <input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} placeholder="22AAAAA0000A1Z5" className="input-field mt-1" />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Logo URL</label>
          <input type="url" value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} placeholder="https://..." className="input-field mt-1" />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
          <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Tell candidates about your company..." className="input-field mt-1 resize-none" />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Address</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Full address" className="input-field mt-1" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">City</label>
            <div className="relative mt-1">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Moodbidri" className="input-field pl-10" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">District</label>
            <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">State</label>
            <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="Karnataka" className="input-field mt-1" />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Webhook URL (for integration)</label>
          <input type="url" value={form.webhook_url} onChange={(e) => setForm({ ...form, webhook_url: e.target.value })} placeholder="https://your-hr-system.com/webhook" className="input-field mt-1" />
          <p className="text-xs text-gray-400 mt-1">We'll send application notifications to this URL</p>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : company ? 'Update Profile' : 'Create Profile'}
        </button>
      </form>
    </div>
  );
}
