import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, Plus, CheckCircle2, XCircle, Trash2, Pencil, ExternalLink } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PLACES, JOB_CATEGORIES, EDUCATION_LEVELS, classifyJob } from '../../../supabase/functions/_shared/taxonomy';
import { formatDate } from '@/lib/utils';
import { cleanExternalUrl, sourceHost } from '@/lib/safe';
import type { Job, JobSource } from '@/lib/types';

interface Msg { id: number; name: string; email: string; message: string; created_at: string; handled: boolean; subject: string | null; category: string | null; email_status: string | null }
interface Sub { id: number; business_name: string; contact_name: string | null; contact_phone: string; contact_email: string | null; title: string; description: string; city: string; job_type: string; salary_min: number | null; salary_max: number | null; created_at: string }
interface ClientError { id: number; message: string; url: string | null; created_at: string }

const blank = { title: '', company_name: '', city: 'Moodbidri', description: '', job_type: 'full-time', salary_min: '', salary_max: '', contact_phone: '', contact_email: '', apply_url: '', source_url: '', category: '', education_required: '', experience_required: '', location_text: '', posted_at: '', last_verified_at: '' };
const today = () => new Date().toISOString().slice(0, 10);
const toDay = (v: string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 10) : '');

/** Admin: add listings staff have personally verified and keep listings fresh. (Occupee jobs sync by themselves.) */
export default function ManageJobs() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [occ, setOcc] = useState<JobSource | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [errors, setErrors] = useState<ClientError[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);

  async function load() {
    const j = await supabase.from('jobs').select('*').neq('source', 'employer').order('created_at', { ascending: false }).limit(200);
    supabase.from('job_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: true }).then(({ data }) => setSubs((data as Sub[]) ?? []));
    supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(20).then(({ data }) => setMsgs((data as Msg[]) ?? []));
    supabase.from('client_errors').select('id,message,url,created_at').order('created_at', { ascending: false }).limit(10).then(({ data }) => setErrors((data as ClientError[]) ?? []));
    supabase.from('job_sources').select('*').eq('key', 'occupee').maybeSingle().then(({ data }) => setOcc((data as JobSource | null) ?? null));
    setJobs((j.data as Job[]) ?? []); setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function syncOccupee() {
    setSyncing(true);
    const { data, error } = await supabase.functions.invoke('sync-occupee', { body: {} });
    setSyncing(false);
    if (error) {
      // A non-2xx answer carries the function's own message in error.context; show that instead of the generic text.
      let why = error.message;
      try { const body = await (error as { context?: Response }).context?.json(); if (body?.message) why = body.message; } catch { /* keep generic text */ }
      showToast(`Sync could not run: ${why}`, 'error');
    }
    else if (!data?.ok) showToast(data?.message ?? 'Sync failed.', 'error');
    else if (data.skipped) showToast(`Not run (${data.reason}).`, 'warning');
    else showToast(`Occupee: ${data.inserted} new, ${data.updated} updated, ${data.closed} closed.`, 'success');
    load();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const f = form;
    if (!f.title.trim() || !f.company_name.trim() || f.description.trim().length < 30) return setErr('Title, employer name and a description of at least 30 characters are required.');
    if (!f.apply_url.trim() && !f.contact_phone.trim() && !f.contact_email.trim()) return setErr('Give at least one verified way to apply: link, phone or email.');
    // Outside listings: both links are checked and cleaned (https only, no tracking parameters, no local or script links).
    let applyUrl: string | null = null; let sourceUrl: string | null = null;
    if (f.apply_url.trim()) { const r = cleanExternalUrl(f.apply_url); if (!r.ok) return setErr(`Apply link: ${r.reason}`); applyUrl = r.url; }
    if (f.source_url.trim()) { const r = cleanExternalUrl(f.source_url); if (!r.ok) return setErr(`Source website link: ${r.reason}`); sourceUrl = r.url; }
    if (applyUrl && !sourceUrl) sourceUrl = applyUrl;
    const sMin = Number(f.salary_min) || 0; const sMax = Number(f.salary_max) || sMin;
    if (sMax && sMax < sMin) return setErr('Salary "to" cannot be lower than salary "from".');
    const posted = f.posted_at || today(); const verified = f.last_verified_at || today();
    if (new Date(posted) > new Date(today()) || new Date(verified) > new Date(today())) return setErr('Posted date and last verified date cannot be in the future.');
    const place = PLACES.find((p) => p.name === f.city);
    const c = classifyJob(f.title, f.description);
    setSaving(true);
    const row = {
      title: f.title.trim(), company_name: f.company_name.trim(), description: f.description.trim(), description_is_summary: false,
      city: f.city, district: place?.district ?? null, location_text: f.location_text.trim() || [f.city, place?.district].filter(Boolean).join(', '), job_type: f.job_type,
      salary_min: sMin, salary_max: sMax, salary_disclosed: sMin > 0, required_skills: c.skills, category: f.category || c.category,
      education_required: f.education_required || c.education, experience_required: f.experience_required === '' ? c.experienceYears : Number(f.experience_required),
      languages_required: c.languages, contact_phone: f.contact_phone.trim() || null, contact_email: f.contact_email.trim() || null,
      apply_url: applyUrl, source_url: sourceUrl, posted_at: new Date(posted).toISOString(), last_verified_at: new Date(verified).toISOString(),
    };
    const { error } = editId
      ? await supabase.from('jobs').update(row).eq('id', editId)
      : await supabase.from('jobs').insert({ ...row, source: 'admin', company_id: null, status: 'open' });
    setSaving(false);
    if (error) return setErr(error.message);
    showToast(editId ? 'Listing updated.' : 'Listing added.', 'success'); setForm(blank); setEditId(null); load();
  }
  function startEdit(j: Job) {
    setErr(''); setEditId(j.id);
    setForm({
      title: j.title, company_name: j.company_name ?? '', city: PLACES.some((p) => p.name === j.city) ? (j.city as string) : 'Moodbidri', description: j.description, job_type: j.job_type,
      salary_min: j.salary_min ? String(j.salary_min) : '', salary_max: j.salary_max ? String(j.salary_max) : '', contact_phone: j.contact_phone ?? '', contact_email: j.contact_email ?? '',
      apply_url: j.apply_url ?? '', source_url: j.source_url ?? '', category: j.category ?? '', education_required: j.education_required ?? '',
      experience_required: j.experience_required === null || j.experience_required === undefined ? '' : String(j.experience_required),
      location_text: j.location_text ?? '', posted_at: toDay(j.posted_at ?? j.created_at), last_verified_at: toDay(j.last_verified_at),
    });
    document.getElementById('add-listing')?.scrollIntoView({ behavior: 'smooth' });
  }
  function cancelEdit() { setEditId(null); setForm(blank); setErr(''); }

  async function approve(x: Sub) {
    const place = PLACES.find((p) => p.name === x.city);
    const c = classifyJob(x.title, x.description);
    const { error } = await supabase.from('jobs').insert({
      source: 'admin', company_id: null, title: x.title, company_name: x.business_name, description: x.description, description_is_summary: false,
      city: x.city, district: place?.district ?? null, location_text: [x.city, place?.district].filter(Boolean).join(', '), job_type: x.job_type,
      salary_min: x.salary_min ?? 0, salary_max: x.salary_max ?? x.salary_min ?? 0, salary_disclosed: (x.salary_min ?? 0) > 0,
      required_skills: c.skills, category: c.category, education_required: c.education, experience_required: c.experienceYears, languages_required: c.languages,
      contact_phone: x.contact_phone, contact_email: x.contact_email, posted_at: new Date().toISOString(), last_verified_at: new Date().toISOString(), status: 'open',
    });
    if (error) return showToast(error.message, 'error');
    await supabase.from('job_submissions').update({ status: 'approved' }).eq('id', x.id);
    showToast('Published.', 'success'); load();
  }
  async function reject(x: Sub) { await supabase.from('job_submissions').update({ status: 'rejected' }).eq('id', x.id); load(); }
  const act = async (id: string, patch: Partial<Job>) => { const { error } = await supabase.from('jobs').update(patch).eq('id', id); if (error) showToast(error.message, 'error'); else load(); };
  const del = async (id: string) => { if (!confirm('Delete this listing?')) return; const { error } = await supabase.from('jobs').delete().eq('id', id); if (error) showToast(error.message, 'error'); else load(); };
  const set = (k: keyof typeof blank, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const lbl = 'mb-1 block text-sm font-medium';

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary-600" /></div>;
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Job listings and sources</h1>

      <section className="card"><h2 className="mb-3 font-semibold">Occupee jobs</h2>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-gray-500">{occ?.last_sync_at ? `Last run ${new Date(occ.last_sync_at).toLocaleString()}: ${occ.last_sync_status}. ${occ.last_sync_message ?? ''}` : 'Not run yet. It also runs by itself when someone opens the Jobs page and the stored copy is older than 30 minutes.'}</p>
          <button className="btn-primary" onClick={syncOccupee} disabled={syncing}>{syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Sync Occupee now</button>
        </div></section>

      <section className="card"><h2 className="mb-1 font-semibold">Jobs shared by employers ({subs.length} waiting)</h2>
        <p className="mb-3 text-sm text-gray-500">Call the number to confirm before you publish.</p>
        {subs.length === 0 ? <p className="text-sm text-gray-500">Nothing waiting.</p> : <ul className="space-y-4">{subs.map((x) => (
          <li key={x.id} className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800">
            <p className="font-medium">{x.title} <span className="text-gray-500">at {x.business_name}, {x.city}</span></p>
            <p className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-gray-300">{x.description}</p>
            <p className="mt-1 text-xs text-gray-500">{x.contact_name ?? 'Contact'}: <a className="underline" href={`tel:${x.contact_phone}`}>{x.contact_phone}</a>{x.contact_email ? ` · ${x.contact_email}` : ''} · {x.job_type}{x.salary_min ? ` · ₹${x.salary_min}${x.salary_max ? `-${x.salary_max}` : ''}/month` : ''}</p>
            <div className="mt-2 flex gap-2"><button className="btn-primary !py-1.5" onClick={() => approve(x)}>Verified: publish</button><button className="btn-secondary !py-1.5" onClick={() => reject(x)}>Reject</button></div></li>))}</ul>}</section>

      <section className="card" id="add-listing"><h2 className="mb-1 font-semibold">{editId ? 'Edit listing' : 'Add a verified listing'}</h2>
        <p className="mb-4 text-sm text-gray-500">Only add jobs you have confirmed with the employer or at an official public listing. Do not guess any detail. Leave unknown fields empty. For a job found on another website, paste that website's page as the source link and the page where people apply as the apply link. Candidates apply there, not on KaushalSetu.</p>
        <form onSubmit={add} className="grid gap-4 sm:grid-cols-2">
          <div><label className={lbl} htmlFor="aj-t">Job title *</label><input id="aj-t" className="input-field" value={form.title} onChange={(e) => set('title', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-c">Employer name *</label><input id="aj-c" className="input-field" value={form.company_name} onChange={(e) => set('company_name', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-l">Town *</label><select id="aj-l" className="input-field" value={form.city} onChange={(e) => set('city', e.target.value)}>{PLACES.map((p) => <option key={p.name}>{p.name}</option>)}</select></div>
          <div className="sm:col-span-2"><label className={lbl} htmlFor="aj-lt">Full location (as the listing gives it, e.g. Paladka, Moodbidri Taluk)</label><input id="aj-lt" className="input-field" value={form.location_text} onChange={(e) => set('location_text', e.target.value)} placeholder="Leave empty to use the town and district" /></div>
          <div><label className={lbl} htmlFor="aj-y">Job type</label><select id="aj-y" className="input-field" value={form.job_type} onChange={(e) => set('job_type', e.target.value)}>{['full-time', 'part-time', 'contract', 'internship'].map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="sm:col-span-2"><label className={lbl} htmlFor="aj-d">Description * (as given by the employer)</label><textarea id="aj-d" rows={5} className="input-field" value={form.description} onChange={(e) => set('description', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-s1">Salary from (₹ per month, optional)</label><input id="aj-s1" type="number" min={0} className="input-field" value={form.salary_min} onChange={(e) => set('salary_min', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-s2">Salary to (₹ per month, optional)</label><input id="aj-s2" type="number" min={0} className="input-field" value={form.salary_max} onChange={(e) => set('salary_max', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-cat">Category (blank = detect)</label><select id="aj-cat" className="input-field" value={form.category} onChange={(e) => set('category', e.target.value)}><option value="">Detect from text</option>{JOB_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>
          <div><label className={lbl} htmlFor="aj-ed">Education (blank = detect)</label><select id="aj-ed" className="input-field" value={form.education_required} onChange={(e) => set('education_required', e.target.value)}><option value="">Detect from text</option>{EDUCATION_LEVELS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div><label className={lbl} htmlFor="aj-ex">Experience in years (blank = detect)</label><input id="aj-ex" type="number" min={0} className="input-field" value={form.experience_required} onChange={(e) => set('experience_required', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-su">Source website page (where you found it)</label><input id="aj-su" className="input-field" value={form.source_url} onChange={(e) => set('source_url', e.target.value)} placeholder="https://" /></div>
          <div><label className={lbl} htmlFor="aj-pd">Posted date (blank = today)</label><input id="aj-pd" type="date" max={today()} className="input-field" value={form.posted_at} onChange={(e) => set('posted_at', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-vd">Last verified date (blank = today)</label><input id="aj-vd" type="date" max={today()} className="input-field" value={form.last_verified_at} onChange={(e) => set('last_verified_at', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-ph">Verified phone</label><input id="aj-ph" className="input-field" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} /></div>
          <div><label className={lbl} htmlFor="aj-em">Verified email</label><input id="aj-em" type="email" className="input-field" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} /></div>
          <div className="sm:col-span-2"><label className={lbl} htmlFor="aj-ap">Original application link</label><input id="aj-ap" className="input-field" value={form.apply_url} onChange={(e) => set('apply_url', e.target.value)} placeholder="https://" /></div>
          {err && <p role="alert" className="text-sm font-medium text-error-600 sm:col-span-2">{err}</p>}
          <div className="sm:col-span-2"><button className="btn-primary" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {editId ? 'Save changes' : 'Add listing'}</button>{editId && <button type="button" className="btn-secondary ml-2" onClick={cancelEdit}>Cancel</button>}</div>
        </form></section>

      <section className="card"><h2 className="mb-2 font-semibold">Contact messages</h2>
        {msgs.length === 0 ? <p className="text-sm text-gray-500">No messages.</p> : <ul className="space-y-3 text-sm">{msgs.map((m) => (<li key={m.id} className={m.handled ? 'opacity-60' : ''}><p className="font-medium">{m.name} · <a className="text-primary-700 underline" href={`mailto:${m.email}`}>{m.email}</a> · {formatDate(m.created_at)}</p>{m.subject && <p>{m.category}: {m.subject}{m.email_status === 'failed' && ' (email failed)'}</p>}<p className="whitespace-pre-wrap text-gray-600 dark:text-gray-300">{m.message}</p>
          {!m.handled && <button className="mt-1 text-xs underline" onClick={async () => { await supabase.from('contact_messages').update({ handled: true }).eq('id', m.id); load(); }}>Mark handled</button>}</li>))}</ul>}</section>

      <section className="card"><h2 className="mb-2 font-semibold">Recent app errors</h2>
        {errors.length === 0 ? <p className="text-sm text-gray-500">None recorded.</p> : <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-300">{errors.map((e) => <li key={e.id}>{formatDate(e.created_at)} · {e.url} · {e.message}</li>)}</ul>}</section>

      <section><h2 className="mb-3 font-semibold">Feed and staff listings ({jobs.length})</h2>
        {jobs.length === 0 ? <p className="text-sm text-gray-500">None yet.</p> : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800"><table className="w-full text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900"><tr><th className="p-3">Job</th><th className="p-3">Source</th><th className="p-3">Status</th><th className="p-3">Last verified</th><th className="p-3" /></tr></thead>
            <tbody>{jobs.map((j) => (<tr key={j.id} className="border-t border-gray-100 dark:border-gray-800"><td className="p-3"><p className="font-medium">{j.title}</p><p className="text-xs text-gray-500">{j.company_name} · {j.location_text || j.city}</p></td><td className="p-3">{j.source === 'admin' ? (sourceHost(j) ?? 'staff') : j.source}</td><td className="p-3 capitalize">{j.status === 'open' ? 'Active' : 'Deactivated'}</td><td className="p-3">{formatDate(j.last_verified_at ?? j.created_at)}</td>
              <td className="p-3"><div className="flex justify-end gap-1">
                {j.source === 'admin' && <button title="Edit" aria-label="Edit listing" className="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-800" onClick={() => startEdit(j)}><Pencil className="h-4 w-4" /></button>}
                {j.apply_url && <a title="Open the original application link" aria-label="Open the original application link" className="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-800" href={j.apply_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a>}
                <button title="Mark verified today" aria-label="Mark verified today" className="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-800" onClick={() => act(j.id, { last_verified_at: new Date().toISOString() })}><CheckCircle2 className="h-4 w-4" /></button>
                <button title={j.status === 'open' ? 'Deactivate (hide from candidates)' : 'Activate'} aria-label={j.status === 'open' ? 'Deactivate listing' : 'Activate listing'} className="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-800" onClick={() => act(j.id, { status: j.status === 'open' ? 'closed' : 'open' })}><XCircle className="h-4 w-4" /></button>
                <button title="Delete" aria-label="Delete listing" className="rounded p-2 text-error-600 hover:bg-error-50" onClick={() => del(j.id)}><Trash2 className="h-4 w-4" /></button></div></td></tr>))}</tbody></table></div>)}</section>
    </div>
  );
}
