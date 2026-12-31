import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PLACES } from '../../../supabase/functions/_shared/taxonomy';

const blank = { business_name: '', contact_name: '', contact_phone: '', contact_email: '', title: '', description: '', city: 'Moodbidri', job_type: 'full-time', salary_min: '', salary_max: '', website: '' };

/** Public form for local employers. No account. Staff review and call to verify before anything is published. */
export default function ShareJob() {
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof blank, v: string) => setF((x) => ({ ...x, [k]: v }));
  const lbl = 'mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300';

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (f.website) { setDone(true); return; } // hidden field: bots fill it, people never see it
    if (!/^[+0-9 ()-]{10,15}$/.test(f.contact_phone.trim())) return setErr('Please enter a valid phone number (10 digits).');
    const min = f.salary_min ? Number(f.salary_min) : null; const max = f.salary_max ? Number(f.salary_max) : null;
    if (min !== null && max !== null && max < min) return setErr('Maximum salary cannot be lower than the minimum.');
    setBusy(true);
    const { error } = await supabase.from('job_submissions').insert({
      business_name: f.business_name.trim(), contact_name: f.contact_name.trim() || null, contact_phone: f.contact_phone.trim(), contact_email: f.contact_email.trim() || null,
      title: f.title.trim(), description: f.description.trim(), city: f.city, job_type: f.job_type, salary_min: min, salary_max: max,
    });
    setBusy(false);
    if (error) return setErr('Could not send. Please check the details and try again.');
    setDone(true);
  }

  if (done) return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-success-600" />
      <h1 className="mt-4 text-2xl font-bold text-gray-900 dark:text-white">Thank you</h1>
      <p className="mt-2 text-gray-600 dark:text-gray-300">We received your job. Our team will check it, and may call the number you gave, before it appears on the site.</p>
      <div className="mt-6 flex justify-center gap-3"><button className="btn-secondary" onClick={() => { setF(blank); setDone(false); }}>Share another job</button><Link to="/jobs" className="btn-primary">See jobs</Link></div>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Hiring in Moodbidri? Share your job</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Free, and no account needed. We check every job before it goes live, and may call you to confirm. Only true details please.</p>
      <form onSubmit={submit} className="card mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className={lbl} htmlFor="s-biz">Business / employer name *</label><input id="s-biz" required minLength={2} maxLength={120} className="input-field" value={f.business_name} onChange={(e) => set('business_name', e.target.value)} /></div>
        <div><label className={lbl} htmlFor="s-cn">Contact person</label><input id="s-cn" maxLength={100} className="input-field" value={f.contact_name} onChange={(e) => set('contact_name', e.target.value)} /></div>
        <div><label className={lbl} htmlFor="s-ph">Phone number *</label><input id="s-ph" required inputMode="tel" className="input-field" value={f.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={lbl} htmlFor="s-em">Email (optional)</label><input id="s-em" type="email" className="input-field" value={f.contact_email} onChange={(e) => set('contact_email', e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={lbl} htmlFor="s-t">Job title *</label><input id="s-t" required minLength={3} maxLength={150} className="input-field" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Tailor, Shop assistant, Driver" /></div>
        <div className="sm:col-span-2"><label className={lbl} htmlFor="s-d">What is the work? Education, experience, timings *</label><textarea id="s-d" required minLength={20} maxLength={3000} rows={5} className="input-field" value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div><label className={lbl} htmlFor="s-c">Town *</label><select id="s-c" className="input-field" value={f.city} onChange={(e) => set('city', e.target.value)}>{PLACES.map((p) => <option key={p.name}>{p.name}</option>)}</select></div>
        <div><label className={lbl} htmlFor="s-j">Type</label><select id="s-j" className="input-field" value={f.job_type} onChange={(e) => set('job_type', e.target.value)}>{['full-time', 'part-time', 'contract', 'internship'].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label className={lbl} htmlFor="s-s1">Salary from (₹ per month, optional)</label><input id="s-s1" type="number" min={0} max={1000000} className="input-field" value={f.salary_min} onChange={(e) => set('salary_min', e.target.value)} /></div>
        <div><label className={lbl} htmlFor="s-s2">Salary to (₹ per month, optional)</label><input id="s-s2" type="number" min={0} max={1000000} className="input-field" value={f.salary_max} onChange={(e) => set('salary_max', e.target.value)} /></div>
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set('website', e.target.value)} /></label></div>
        {err && <p role="alert" className="text-sm font-medium text-error-600 sm:col-span-2">{err}</p>}
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Send for review</button></div>
      </form>
    </div>
  );
}
