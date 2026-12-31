import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, ArrowLeft, Plus, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import type { Skill, Row } from '@/lib/types';

export default function PostJob() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [skills, setSkills] = useState<Skill[]>([]);

  const [form, setForm] = useState({
    title: '',
    description: '',
    required_skills: [] as string[],
    job_type: 'full-time',
    salary_min: 0,
    salary_max: 0,
    city: '',
    district: '',
    vacancies: 1,
    experience_required: 0,
    deadline: '',
    status: 'open',
  });

  const [newSkill, setNewSkill] = useState('');
  const [companyId, setCompanyId] = useState<string | null>(null);

  useEffect(() => {
    fetchSkills();
    fetchCompany();
    if (id) fetchJob();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function fetchSkills() {
    const { data } = await supabase.from('skills').select('*').order('name');
    setSkills((data as Skill[]) || []);
  }

  async function fetchCompany() {
    if (!session?.user) return;
    const { data } = await supabase.from('companies').select('id').eq('owner_id', session.user.id).maybeSingle();
    setCompanyId((data as Row)?.id || null);
  }

  async function fetchJob() {
    const { data } = await supabase.from('jobs').select('*').eq('id', id!).maybeSingle();
    if (data) {
      setForm({
        title: data.title,
        description: data.description,
        required_skills: data.required_skills || [],
        job_type: data.job_type,
        salary_min: data.salary_min,
        salary_max: data.salary_max,
        city: data.city || '',
        district: data.district || '',
        vacancies: data.vacancies,
        experience_required: data.experience_required,
        deadline: data.deadline || '',
        status: data.status,
      });
    }
    setLoading(false);
  }

  function addSkill(skill: string) {
    if (skill && !form.required_skills.includes(skill)) {
      setForm({ ...form, required_skills: [...form.required_skills, skill] });
    }
    setNewSkill('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) {
      showToast('Please create your company profile first', 'error');
      navigate('/company/profile');
      return;
    }
    setSaving(true);
    const payload = {
      company_id: companyId,
      title: form.title,
      description: form.description,
      required_skills: form.required_skills,
      job_type: form.job_type,
      salary_min: form.salary_min,
      salary_max: form.salary_max,
      city: form.city || null,
      district: form.district || null,
      vacancies: form.vacancies,
      experience_required: form.experience_required,
      deadline: form.deadline || null,
      status: form.status,
    };

    if (id) {
      const { error } = await supabase.from('jobs').update(payload).eq('id', id);
      if (error) showToast(error.message, 'error');
      else { showToast('Job updated successfully', 'success'); navigate('/company/manage-jobs'); }
    } else {
      const { error } = await supabase.from('jobs').insert(payload);
      if (error) showToast(error.message, 'error');
      else { showToast('Job posted successfully', 'success'); navigate('/company/manage-jobs'); }
    }
    setSaving(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <button onClick={() => navigate('/company/manage-jobs')} className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-primary-600 mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Manage Jobs
      </button>

      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{id ? 'Edit Job' : 'Post a New Job'}</h1>

      <form onSubmit={handleSubmit} className="card space-y-5">
        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Job Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Senior Electrician" className="input-field mt-1" />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description *</label>
          <textarea required rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the job responsibilities and requirements..." className="input-field mt-1 resize-none" />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Required Skills</label>
          <div className="mt-1 flex flex-wrap gap-2 mb-2">
            {form.required_skills.map((skill) => (
              <span key={skill} className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300 flex items-center gap-1">
                {skill}
                <button type="button" onClick={() => setForm({ ...form, required_skills: form.required_skills.filter((s) => s !== skill) })}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <select value={newSkill} onChange={(e) => setNewSkill(e.target.value)} className="input-field flex-1">
              <option value="">Select a skill...</option>
              {skills.filter((s) => !form.required_skills.includes(s.name)).map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <button type="button" onClick={() => addSkill(newSkill)} disabled={!newSkill} className="btn-secondary"><Plus className="h-4 w-4" /> Add</button>
          </div>
          <input type="text" placeholder="Or type a custom skill and press Enter" className="input-field mt-2" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill((e.target as HTMLInputElement).value); (e.target as HTMLInputElement).value = ''; } }} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Job Type</label>
            <select value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })} className="input-field mt-1">
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="internship">Internship</option>
              <option value="contract">Contract</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-field mt-1">
              <option value="open">Open</option>
              <option value="draft">Draft</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Salary Min (₹/month)</label>
            <input type="number" min="0" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: parseInt(e.target.value) || 0 })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Salary Max (₹/month)</label>
            <input type="number" min="0" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: parseInt(e.target.value) || 0 })} className="input-field mt-1" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">City</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g., Moodbidri" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">District</label>
            <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Vacancies</label>
            <input type="number" min="1" value={form.vacancies} onChange={(e) => setForm({ ...form, vacancies: parseInt(e.target.value) || 1 })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Experience (years)</label>
            <input type="number" min="0" value={form.experience_required} onChange={(e) => setForm({ ...form, experience_required: parseInt(e.target.value) || 0 })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Deadline</label>
            <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="input-field mt-1" />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : id ? 'Update Job' : 'Post Job'}
        </button>
      </form>
    </div>
  );
}
