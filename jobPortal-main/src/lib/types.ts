export type UserRole = 'candidate' | 'company' | 'trainer' | 'admin';

export interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  age?: number | null;
  profile_photo: string | null;
  is_verified: boolean;
  is_active: boolean;
  /** Undefined until the onboarding migration has been applied. */
  onboarding_completed?: boolean;
  preferences?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: string;
  owner_id: string;
  company_name: string;
  industry: string | null;
  size: string | null;
  website: string | null;
  logo_url: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
}

/** Owner/admin-only company fields (table company_private). Never shown publicly. */
export interface CompanyPrivate {
  company_id: string;
  gst_number: string | null;
  webhook_url: string | null;
  api_key_hash: string | null;
}

export interface Job {
  id: string;
  company_id: string | null;
  title: string;
  description: string;
  required_skills: string[];
  job_type: string;
  salary_min: number;
  salary_max: number;
  city: string | null;
  district: string | null;
  vacancies: number;
  /** null = the listing does not say. 0 = no experience needed. */
  experience_required: number | null;
  deadline: string | null;
  status: string;
  views: number;
  created_at: string;
  updated_at: string;
  company?: Company | null;
  /** 'employer' = posted on KaushalSetu, 'admin' = added by staff, otherwise an outside feed key (e.g. 'occupee'). */
  source: string;
  source_url: string | null;
  apply_url: string | null;
  external_id: string | null;
  company_name: string | null;
  location_text: string | null;
  category: string | null;
  education_required: string | null;
  languages_required: string[];
  contact_email: string | null;
  contact_phone: string | null;
  posted_at: string | null;
  last_verified_at: string | null;
  description_is_summary: boolean;
  salary_disclosed: boolean;
}

export interface JobSource {
  key: string;
  name: string;
  website: string | null;
  attribution: string | null;
  enabled: boolean;
  last_sync_at: string | null;
  last_sync_status: string | null;
  last_sync_message: string | null;
  last_sync_count: number | null;
}

export interface Certification {
  id: string;
  user_id: string;
  name: string;
  issuer: string | null;
  completed_on: string | null;
  file_path: string | null;
  file_name: string | null;
  created_at: string;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  kind: 'course' | 'platform' | 'training_centre';
  cost_type: 'free' | 'freemium' | 'paid' | 'varies';
  cost_note: string | null;
  description: string;
  skills: string[];
  level: 'beginner' | 'intermediate' | 'advanced';
  languages: string[];
  duration_text: string | null;
  certificate: boolean;
  entry_level: boolean;
  url_verified: boolean;
  verified_on: string;
  verification_note: string;
}

export interface LearningProgress {
  user_id: string;
  resource_id: string;
  status: 'saved' | 'in_progress' | 'completed';
  progress: number;
  updated_at: string;
}

export interface Application {
  id: string;
  job_id: string;
  candidate_id: string;
  resume_url: string | null;
  cover_note: string | null;
  status: string;
  match_score: number;
  applied_at: string;
  updated_at: string;
  job?: Job;
  candidate?: Profile;
}

export interface CandidateProfile {
  id: string;
  user_id: string;
  education: string | null;
  skills: string[];
  experience_years: number;
  resume_url: string | null;
  preferred_job_type: string | null;
  preferred_locations: string[];
  languages: string[];
  bio: string | null;
  education_level?: string | null;
  institution?: string | null;
  qualification?: string | null;
  field_of_study?: string | null;
  study_status?: 'studying' | 'completed' | null;
  interests?: string[];
  learn_interests?: string[];
  desired_career?: string | null;
  resume_path?: string | null;
  resume_name?: string | null;
  setup_step?: number;
  setup_completed?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  category: string | null;
  skills_taught: string[];
  trainer_id: string | null;
  institute: string | null;
  mode: string;
  duration: string | null;
  fee: number;
  city: string | null;
  district: string | null;
  start_date: string | null;
  seats: number;
  is_government_scheme: boolean;
  certificate_provided: boolean;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  course_id: string;
  candidate_id: string;
  status: string;
  progress: number;
  certificate_url: string | null;
  enrolled_at: string;
  updated_at: string;
  course?: Course;
}

export interface Scheme {
  id: string;
  name: string;
  description: string;
  eligibility: string | null;
  benefits: string | null;
  documents_required: string[];
  apply_link: string | null;
  state: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string | null;
  demand_level: string;
  created_at: string;
}

export interface SavedJob {
  id: string;
  user_id: string;
  job_id: string;
  created_at: string;
  job?: Job;
}

export function calculateMatchScore(
  candidateSkills: string[],
  candidateCity: string | null,
  jobSkills: string[],
  jobCity: string | null
): number {
  if (jobSkills.length === 0) return 50;
  const normalizedCandidate = candidateSkills.map((s) => s.toLowerCase());
  const matched = jobSkills.filter((s) => normalizedCandidate.includes(s.toLowerCase()));
  const skillScore = (matched.length / jobSkills.length) * 70;
  let locationScore = 0;
  if (candidateCity && jobCity) {
    locationScore = candidateCity.toLowerCase() === jobCity.toLowerCase() ? 30 : 15;
  } else if (!jobCity) {
    locationScore = 15;
  }
  return Math.round(Math.min(skillScore + locationScore, 100));
}

/** Loose shape for joined/untyped Supabase rows. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
