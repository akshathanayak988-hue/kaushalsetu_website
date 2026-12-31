import { supabase } from '@/lib/supabase';
import type { Certification } from '@/lib/types';
import { normalizeSkills, educationRank } from '../../supabase/functions/_shared/taxonomy';

/** Everything the candidate tells us about themselves, in one editable object. */
export interface CandidateData {
  name: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  age: number | null;
  educationLevel: string;
  institution: string;
  qualification: string;
  fieldOfStudy: string;
  studyStatus: 'studying' | 'completed' | '';
  languages: string[];
  skills: string[];
  interests: string[];
  learnInterests: string[];
  experienceYears: number;
  desiredCareer: string;
  certifications: Certification[];
  resume: { path: string; name: string } | null;
}

export const EMPTY_CANDIDATE: CandidateData = {
  name: '', email: '', phone: '', city: '', district: '', age: null,
  educationLevel: '', institution: '', qualification: '', fieldOfStudy: '', studyStatus: '',
  languages: [], skills: [], interests: [], learnInterests: [], experienceYears: 0, desiredCareer: '',
  certifications: [], resume: null,
};

export async function loadCandidate(userId: string, fallbackEmail = ''): Promise<{ data: CandidateData; setupStep: number; setupCompleted: boolean }> {
  const [{ data: p }, { data: cp }, { data: certs }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('candidate_profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('certifications').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
  ]);
  const data: CandidateData = {
    name: p?.name ?? '',
    email: p?.email ?? fallbackEmail,
    phone: p?.phone ?? '',
    city: p?.city ?? '',
    district: p?.district ?? '',
    age: p?.age ?? null,
    educationLevel: cp?.education_level ?? cp?.education ?? '',
    institution: cp?.institution ?? '',
    qualification: cp?.qualification ?? '',
    fieldOfStudy: cp?.field_of_study ?? '',
    studyStatus: cp?.study_status ?? '',
    languages: cp?.languages ?? [],
    skills: normalizeSkills(cp?.skills ?? []),
    interests: cp?.interests ?? [],
    learnInterests: cp?.learn_interests ?? [],
    experienceYears: cp?.experience_years ?? 0,
    desiredCareer: cp?.desired_career ?? '',
    certifications: (certs as Certification[] | null) ?? [],
    resume: cp?.resume_path ? { path: cp.resume_path, name: cp.resume_name ?? 'Resume.pdf' } : null,
  };
  return { data, setupStep: cp?.setup_step ?? 0, setupCompleted: cp?.setup_completed ?? false };
}

/** Save profile fields (not certifications, which are saved row by row). Returns an error message or null. */
export async function saveCandidate(userId: string, d: CandidateData, extra: { setupStep?: number; setupCompleted?: boolean } = {}): Promise<string | null> {
  const { error: e1 } = await supabase.from('profiles').update({
    name: d.name.trim(),
    phone: d.phone.trim() || null,
    city: d.city.trim() || null,
    district: d.district.trim() || null,
    age: d.age,
  }).eq('id', userId);
  if (e1) return e1.message;

  const row = {
    user_id: userId,
    education: d.educationLevel || null,
    education_level: d.educationLevel || null,
    institution: d.institution.trim() || null,
    qualification: d.qualification.trim() || null,
    field_of_study: d.fieldOfStudy.trim() || null,
    study_status: d.studyStatus || null,
    languages: d.languages,
    skills: normalizeSkills(d.skills),
    interests: d.interests,
    learn_interests: d.learnInterests,
    experience_years: d.experienceYears,
    desired_career: d.desiredCareer.trim() || null,
    resume_path: d.resume?.path ?? null,
    resume_name: d.resume?.name ?? null,
    preferred_locations: d.city.trim() ? [d.city.trim()] : [],
    ...(extra.setupStep !== undefined ? { setup_step: extra.setupStep } : {}),
    ...(extra.setupCompleted !== undefined ? { setup_completed: extra.setupCompleted } : {}),
  };
  const { error: e2 } = await supabase.from('candidate_profiles').upsert(row, { onConflict: 'user_id' });
  return e2 ? e2.message : null;
}

/** Completion %: each section counts equally; optional items (age, resume) never lower it. */
export function profileCompletion(d: CandidateData): { percent: number; missing: string[] } {
  const checks: [string, boolean][] = [
    ['Name and phone', !!d.name.trim() && !!d.phone.trim()],
    ['Location', !!d.city.trim()],
    ['Education', !!d.educationLevel],
    ['Languages', d.languages.length > 0],
    ['Skills', d.skills.length > 0],
    ['Interests', d.interests.length > 0],
    ['Certifications', d.certifications.length > 0],
    ['Resume (optional)', !!d.resume],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([n]) => n) };
}

/** Stable fingerprint of the fields the analysis reads, to know when a saved analysis is stale. */
export function profileHash(d: CandidateData): string {
  const key = JSON.stringify([
    d.educationLevel, d.studyStatus, d.fieldOfStudy, [...d.languages].sort(), [...d.skills].sort(), [...d.interests].sort(),
    [...d.learnInterests].sort(), d.experienceYears, d.city, d.desiredCareer, d.certifications.map((c) => c.name).sort(), !!d.resume,
  ]);
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const isEntryLevel = (d: CandidateData) => (educationRank(d.educationLevel) ?? 0) <= 2 || d.experienceYears < 1;

// -------- file uploads (private buckets, one folder per user) --------
const MAX_BYTES = 5 * 1024 * 1024;

export function validateFile(file: File, kinds: ('pdf' | 'image')[]): string | null {
  if (file.size > MAX_BYTES) return 'File is larger than 5 MB.';
  const okPdf = kinds.includes('pdf') && file.type === 'application/pdf';
  const okImg = kinds.includes('image') && ['image/jpeg', 'image/png'].includes(file.type);
  if (!okPdf && !okImg) return kinds.includes('image') ? 'Please upload a PDF, JPG or PNG file.' : 'Please upload a PDF file.';
  return null;
}

const safeName = (n: string) => n.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);

export async function uploadPrivateFile(bucket: 'resumes' | 'certificates', userId: string, file: File): Promise<{ path: string; error: string | null }> {
  const path = `${userId}/${Date.now()}-${safeName(file.name)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  return { path, error: error ? error.message : null };
}

export async function removePrivateFile(bucket: 'resumes' | 'certificates', path: string) {
  await supabase.storage.from(bucket).remove([path]);
}

export async function openPrivateFile(bucket: 'resumes' | 'certificates', path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
  if (error || !data) return null;
  window.open(data.signedUrl, '_blank', 'noopener');
  return data.signedUrl;
}
