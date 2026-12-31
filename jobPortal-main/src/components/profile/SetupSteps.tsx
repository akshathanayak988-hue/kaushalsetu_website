import { useMemo, useRef, useState } from 'react';
import { FileText, Loader2, Plus, Trash2, Upload, X, ExternalLink, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { openPrivateFile, removePrivateFile, uploadPrivateFile, validateFile, type CandidateData } from '@/lib/profile';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/utils';
import type { Certification } from '@/lib/types';
import {
  ALL_SKILLS, EDUCATION_LEVELS, JOB_CATEGORIES, LANGUAGES, PLACES, SKILL_CATALOG,
} from '../../../supabase/functions/_shared/taxonomy';

export interface StepProps {
  data: CandidateData;
  onChange: (patch: Partial<CandidateData>) => void;
  userId: string;
}

export const STEP_TITLES = ['Personal', 'Education', 'Languages', 'Skills', 'Interests', 'Certificates', 'Resume'] as const;

/** Returns an error message if the step cannot be continued yet, otherwise null. Only essentials are required. */
export function validateStep(index: number, d: CandidateData): string | null {
  switch (index) {
    case 0:
      if (!d.name.trim()) return 'Please enter your name.';
      if (!/^[+0-9 ()-]{10,15}$/.test(d.phone.trim())) return 'Please enter a valid phone number (10 digits).';
      if (!d.city.trim()) return 'Please choose or type your town or city.';
      if (d.age !== null && (d.age < 14 || d.age > 90)) return 'Age must be between 14 and 90, or leave it empty.';
      return null;
    case 1: return d.educationLevel ? null : 'Please choose your education level.';
    case 2: return d.languages.length ? null : 'Pick at least one language.';
    case 3: return d.skills.length ? null : 'Pick at least one skill. If you have none yet, add one you want to build.';
    case 4: return d.interests.length || d.learnInterests.length ? null : 'Pick at least one job category or skill you want to learn.';
    default: return null; // certificates and resume are optional
  }
}

const label = 'mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300';

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors',
        on ? 'border-primary-700 bg-primary-800 text-white dark:border-accent-500 dark:bg-accent-500 dark:text-gray-950'
          : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200')}>
      {children}
    </button>
  );
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function AddCustom({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); if (t) { onAdd(t.slice(0, 40)); setV(''); } };
  return (
    <div className="flex gap-2">
      <input className="input-field" value={v} placeholder={placeholder} maxLength={40}
        onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      <button type="button" className="btn-secondary shrink-0" onClick={add}><Plus className="h-4 w-4" /> Add</button>
    </div>
  );
}

export function PersonalStep({ data, onChange }: StepProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={label} htmlFor="p-name">Full name *</label>
        <input id="p-name" className="input-field" value={data.name} onChange={(e) => onChange({ name: e.target.value })} autoComplete="name" /></div>
      <div><label className={label} htmlFor="p-email">Email</label>
        <input id="p-email" className="input-field opacity-70" value={data.email} readOnly /></div>
      <div><label className={label} htmlFor="p-phone">Phone *</label>
        <input id="p-phone" className="input-field" inputMode="tel" value={data.phone} onChange={(e) => onChange({ phone: e.target.value })} placeholder="10-digit mobile number" autoComplete="tel" /></div>
      <div><label className={label} htmlFor="p-city">Town / city *</label>
        <input id="p-city" list="places" className="input-field" value={data.city}
          onChange={(e) => {
            const v = e.target.value;
            const hit = PLACES.find((p) => p.name.toLowerCase() === v.trim().toLowerCase());
            onChange({ city: v, ...(hit ? { district: hit.district } : {}) });
          }} placeholder="Start with Moodbidri" />
        <datalist id="places">{PLACES.map((p) => <option key={p.name} value={p.name}>{p.district}</option>)}</datalist></div>
      <div><label className={label} htmlFor="p-district">District</label>
        <input id="p-district" className="input-field" value={data.district} onChange={(e) => onChange({ district: e.target.value })} placeholder="Dakshina Kannada" /></div>
      <div><label className={label} htmlFor="p-age">Age (optional)</label>
        <input id="p-age" type="number" min={14} max={90} className="input-field" value={data.age ?? ''}
          onChange={(e) => onChange({ age: e.target.value === '' ? null : Number(e.target.value) })} /></div>
      <div><label className={label} htmlFor="p-exp">Years of work experience</label>
        <input id="p-exp" type="number" min={0} max={60} className="input-field" value={data.experienceYears}
          onChange={(e) => onChange({ experienceYears: Math.max(0, Math.min(60, Number(e.target.value) || 0)) })} /></div>
    </div>
  );
}

export function EducationStep({ data, onChange }: StepProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={label}>Highest education level *</label>
        <div className="flex flex-wrap gap-2">{EDUCATION_LEVELS.map((l) => <Chip key={l} on={data.educationLevel === l} onClick={() => onChange({ educationLevel: l })}>{l}</Chip>)}</div></div>
      <div><label className={label} htmlFor="e-inst">School / college</label>
        <input id="e-inst" className="input-field" value={data.institution} onChange={(e) => onChange({ institution: e.target.value })} /></div>
      <div><label className={label} htmlFor="e-qual">Qualification</label>
        <input id="e-qual" className="input-field" value={data.qualification} onChange={(e) => onChange({ qualification: e.target.value })} placeholder="e.g. SSLC, PUC, B.Com, ITI Fitter" /></div>
      <div><label className={label} htmlFor="e-field">Field of study</label>
        <input id="e-field" className="input-field" value={data.fieldOfStudy} onChange={(e) => onChange({ fieldOfStudy: e.target.value })} /></div>
      <div><label className={label}>Status</label>
        <div className="flex gap-2">
          <Chip on={data.studyStatus === 'studying'} onClick={() => onChange({ studyStatus: 'studying' })}>Currently studying</Chip>
          <Chip on={data.studyStatus === 'completed'} onClick={() => onChange({ studyStatus: 'completed' })}>Completed</Chip>
        </div></div>
    </div>
  );
}

export function LanguagesStep({ data, onChange }: StepProps) {
  const options = [...LANGUAGES, ...data.languages.filter((l) => !LANGUAGES.includes(l))];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{options.map((l) => <Chip key={l} on={data.languages.includes(l)} onClick={() => onChange({ languages: toggle(data.languages, l) })}>{l}</Chip>)}</div>
      <div><label className={label}>Add another language</label>
        <AddCustom placeholder="e.g. Konkani" onAdd={(v) => !data.languages.includes(v) && onChange({ languages: [...data.languages, v] })} /></div>
    </div>
  );
}

export function SkillsStep({ data, onChange }: StepProps) {
  const [q, setQ] = useState('');
  const custom = data.skills.filter((s) => !ALL_SKILLS.includes(s));
  const groups = useMemo(() => SKILL_CATALOG.map((g) => ({ ...g, skills: g.skills.filter((s) => s.toLowerCase().includes(q.toLowerCase())) })).filter((g) => g.skills.length), [q]);
  return (
    <div className="space-y-5">
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
        <input className="input-field pl-9" placeholder="Search skills" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search skills" /></div>
      <p className="text-sm text-gray-500">{data.skills.length} selected</p>
      {groups.map((g) => (
        <div key={g.category}><h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">{g.category}</h3>
          <div className="flex flex-wrap gap-2">{g.skills.map((s) => <Chip key={s} on={data.skills.includes(s)} onClick={() => onChange({ skills: toggle(data.skills, s) })}>{s}</Chip>)}</div></div>
      ))}
      {groups.length === 0 && <p className="text-sm text-gray-500">No listed skill matches. Add it below.</p>}
      {custom.length > 0 && (
        <div><h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Your own skills</h3>
          <div className="flex flex-wrap gap-2">{custom.map((s) => <Chip key={s} on onClick={() => onChange({ skills: toggle(data.skills, s) })}>{s} <X className="ml-1 inline h-3 w-3" /></Chip>)}</div></div>
      )}
      <div><label className={label}>Add a skill that is not listed</label>
        <AddCustom placeholder="e.g. Rangoli design" onAdd={(v) => !data.skills.includes(v) && onChange({ skills: [...data.skills, v] })} /></div>
    </div>
  );
}

export function InterestsStep({ data, onChange }: StepProps) {
  const customLearn = data.learnInterests.filter((s) => !ALL_SKILLS.includes(s));
  return (
    <div className="space-y-6">
      <div><h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Job categories you like</h3>
        <div className="flex flex-wrap gap-2">{JOB_CATEGORIES.filter((c) => c.id !== 'other').map((c) => <Chip key={c.id} on={data.interests.includes(c.id)} onClick={() => onChange({ interests: toggle(data.interests, c.id) })}>{c.label}</Chip>)}</div></div>
      <div><h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Skills you want to learn</h3>
        <div className="flex flex-wrap gap-2">{[...ALL_SKILLS, ...customLearn].filter((s) => !data.skills.includes(s)).map((s) => <Chip key={s} on={data.learnInterests.includes(s)} onClick={() => onChange({ learnInterests: toggle(data.learnInterests, s) })}>{s}</Chip>)}</div>
        <div className="mt-3"><AddCustom placeholder="Another skill to learn" onAdd={(v) => !data.learnInterests.includes(v) && onChange({ learnInterests: [...data.learnInterests, v] })} /></div></div>
      <div><label className={label} htmlFor="i-career">Career goal (optional)</label>
        <input id="i-career" className="input-field" value={data.desiredCareer} maxLength={120} onChange={(e) => onChange({ desiredCareer: e.target.value })} placeholder="e.g. Run my own tailoring shop" /></div>
    </div>
  );
}

export function CertificationsStep({ data, onChange, userId }: StepProps) {
  const { showToast } = useToast();
  const [name, setName] = useState(''); const [issuer, setIssuer] = useState(''); const [date, setDate] = useState('');
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function add() {
    if (!name.trim()) return showToast('Enter the certificate name.', 'error');
    if (file) { const err = validateFile(file, ['pdf', 'image']); if (err) return showToast(err, 'error'); }
    setBusy(true);
    let path: string | null = null;
    if (file) {
      const up = await uploadPrivateFile('certificates', userId, file);
      if (up.error) { setBusy(false); return showToast(`Upload failed: ${up.error}`, 'error'); }
      path = up.path;
    }
    const { data: row, error } = await supabase.from('certifications').insert({
      user_id: userId, name: name.trim(), issuer: issuer.trim() || null, completed_on: date || null, file_path: path, file_name: file?.name ?? null,
    }).select().single();
    setBusy(false);
    if (error || !row) { if (path) await removePrivateFile('certificates', path); return showToast(`Could not save: ${error?.message}`, 'error'); }
    onChange({ certifications: [...data.certifications, row as Certification] });
    setName(''); setIssuer(''); setDate(''); setFile(null); if (fileRef.current) fileRef.current.value = '';
    showToast('Certificate added.', 'success');
  }

  async function remove(c: Certification) {
    const { error } = await supabase.from('certifications').delete().eq('id', c.id);
    if (error) return showToast(error.message, 'error');
    if (c.file_path) await removePrivateFile('certificates', c.file_path);
    onChange({ certifications: data.certifications.filter((x) => x.id !== c.id) });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500">Optional. Add as many as you have. Files stay private to you.</p>
      {data.certifications.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <div className="min-w-0"><p className="truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</p>
            <p className="truncate text-xs text-gray-500">{[c.issuer, c.completed_on].filter(Boolean).join(' · ') || 'No details'}</p></div>
          <div className="flex shrink-0 gap-1">
            {c.file_path && <button type="button" className="rounded p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View file" onClick={async () => { if (!(await openPrivateFile('certificates', c.file_path!))) showToast('Could not open file.', 'error'); }}><ExternalLink className="h-4 w-4" /></button>}
            <button type="button" className="rounded p-2 text-error-600 hover:bg-error-50 dark:hover:bg-error-950" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      <div className="grid gap-3 rounded-xl border border-dashed border-gray-300 p-4 dark:border-gray-700 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className={label} htmlFor="c-name">Certificate name</label><input id="c-name" className="input-field" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className={label} htmlFor="c-issuer">Issuing organisation</label><input id="c-issuer" className="input-field" value={issuer} onChange={(e) => setIssuer(e.target.value)} /></div>
        <div><label className={label} htmlFor="c-date">Completion date</label><input id="c-date" type="date" max={new Date().toISOString().slice(0, 10)} className="input-field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={label} htmlFor="c-file">Certificate file (PDF, JPG or PNG, up to 5 MB)</label>
          <input id="c-file" ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" className="block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div className="sm:col-span-2"><button type="button" className="btn-primary" onClick={add} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add certificate</button></div>
      </div>
    </div>
  );
}

export function ResumeStep({ data, onChange, userId }: StepProps) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  async function pick(f: File | undefined) {
    if (!f) return;
    const err = validateFile(f, ['pdf']); if (err) return showToast(err, 'error');
    setBusy(true);
    const up = await uploadPrivateFile('resumes', userId, f);
    if (up.error) { setBusy(false); return showToast(`Upload failed: ${up.error}`, 'error'); }
    if (data.resume) await removePrivateFile('resumes', data.resume.path);
    const { error } = await supabase.from('candidate_profiles').upsert({ user_id: userId, resume_path: up.path, resume_name: f.name }, { onConflict: 'user_id' });
    setBusy(false);
    if (error) return showToast(error.message, 'error');
    onChange({ resume: { path: up.path, name: f.name } });
    showToast('Resume uploaded.', 'success');
  }
  async function remove() {
    if (!data.resume) return;
    const { error } = await supabase.from('candidate_profiles').update({ resume_path: null, resume_name: null }).eq('user_id', userId);
    if (error) return showToast(error.message, 'error');
    await removePrivateFile('resumes', data.resume.path);
    onChange({ resume: null });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">A resume is optional. Most local jobs do not need one.</p>
      {data.resume ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <span className="flex min-w-0 items-center gap-2 text-sm"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">{data.resume.name}</span></span>
          <div className="flex gap-1">
            <button type="button" className="btn-secondary !px-3 !py-1.5" onClick={async () => { if (!(await openPrivateFile('resumes', data.resume!.path))) showToast('Could not open file.', 'error'); }}>View</button>
            <button type="button" className="btn-secondary !px-3 !py-1.5" onClick={remove}>Remove</button>
          </div>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-600 hover:border-primary-600 dark:border-gray-700 dark:text-gray-300">
          {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
          Upload a PDF resume (up to 5 MB)
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} disabled={busy} />
        </label>
      )}
    </div>
  );
}

export const STEP_COMPONENTS = [PersonalStep, EducationStep, LanguagesStep, SkillsStep, InterestsStep, CertificationsStep, ResumeStep];
