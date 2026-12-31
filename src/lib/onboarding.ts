import {
  Briefcase, GraduationCap, Landmark, Hammer, Zap, Wrench, Scissors, Flame, Monitor, Keyboard, Calculator,
  Sparkles, Smartphone, Car, ChefHat, MessageCircle, Sun, Sprout, School, BookOpen, Award, UserRound,
  Clock, CalendarClock, FileSignature, Building2, Factory, ShoppingBag, HeartPulse, Truck, Laptop,
  Users, Languages, Wifi, MapPinned, Handshake, Search, Banknote,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { UserRole } from '@/lib/types';

export interface Option {
  value: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
}

export type StepKind = 'location' | 'multi' | 'single' | 'intro';

export interface Step {
  id: string;
  kind: StepKind;
  title: string;
  subtitle: string;
  options?: Option[];
  /** Minimum picks before Continue unlocks. 0 means the step can be skipped. */
  min?: number;
}

const goals: Option[] = [
  { value: 'jobs', label: 'Find a job', icon: Briefcase },
  { value: 'training', label: 'Learn a skill', icon: GraduationCap },
  { value: 'schemes', label: 'Government schemes', icon: Landmark },
  { value: 'apprenticeship', label: 'Apprenticeship', icon: Handshake },
];

// Names match the seeded `skills` table so the match score works straight away.
export const skillOptions: Option[] = [
  { value: 'Electrician', label: 'Electrician', icon: Zap },
  { value: 'Plumbing', label: 'Plumbing', icon: Wrench },
  { value: 'Tailoring', label: 'Tailoring', icon: Scissors },
  { value: 'Welding', label: 'Welding', icon: Flame },
  { value: 'Carpentry', label: 'Carpentry', icon: Hammer },
  { value: 'Computer Basics', label: 'Computer basics', icon: Monitor },
  { value: 'Data Entry', label: 'Data entry', icon: Keyboard },
  { value: 'Tally Accounting', label: 'Tally accounting', icon: Calculator },
  { value: 'Beauty & Wellness', label: 'Beauty and wellness', icon: Sparkles },
  { value: 'Mobile Repair', label: 'Mobile repair', icon: Smartphone },
  { value: 'Driving (LMV)', label: 'Driving (LMV)', icon: Car },
  { value: 'Cooking & Bakery', label: 'Cooking and bakery', icon: ChefHat },
  { value: 'Spoken English', label: 'Spoken English', icon: MessageCircle },
  { value: 'Solar Panel Installation', label: 'Solar installation', icon: Sun },
  { value: 'Organic Farming', label: 'Organic farming', icon: Sprout },
];

const education: Option[] = [
  { value: 'Below 10th', label: 'Below 10th', icon: BookOpen },
  { value: '10th Pass', label: '10th pass', icon: School },
  { value: '12th Pass', label: '12th pass', icon: School },
  { value: 'ITI / Diploma', label: 'ITI or diploma', icon: Wrench },
  { value: 'Graduate', label: 'Graduate', icon: GraduationCap },
  { value: 'Postgraduate', label: 'Postgraduate', icon: Award },
];

export const experienceOptions: (Option & { years: number })[] = [
  { value: 'fresher', label: 'Fresher', hint: 'No work experience yet', icon: UserRound, years: 0 },
  { value: '<1', label: 'Under 1 year', icon: Clock, years: 1 },
  { value: '1-3', label: '1 to 3 years', icon: Clock, years: 2 },
  { value: '3-5', label: '3 to 5 years', icon: Clock, years: 4 },
  { value: '5+', label: '5+ years', icon: Clock, years: 5 },
];

const jobTypes: Option[] = [
  { value: 'full-time', label: 'Full-time', icon: Briefcase },
  { value: 'part-time', label: 'Part-time', icon: Clock },
  { value: 'contract', label: 'Contract', icon: FileSignature },
  { value: 'internship', label: 'Internship', icon: CalendarClock },
];

export const languageOptions: Option[] = [
  'Kannada', 'Tulu', 'Konkani', 'English', 'Hindi', 'Malayalam', 'Tamil', 'Telugu', 'Marathi', 'Beary',
].map((l) => ({ value: l, label: l, icon: Languages }));

const industries: Option[] = [
  { value: 'Manufacturing', label: 'Manufacturing', icon: Factory },
  { value: 'Construction', label: 'Construction', icon: Hammer },
  { value: 'Retail', label: 'Retail', icon: ShoppingBag },
  { value: 'Healthcare', label: 'Healthcare', icon: HeartPulse },
  { value: 'Logistics', label: 'Logistics', icon: Truck },
  { value: 'IT & Services', label: 'IT and services', icon: Laptop },
  { value: 'Hospitality', label: 'Hospitality', icon: ChefHat },
  { value: 'Agriculture', label: 'Agriculture', icon: Sprout },
];

const companySizes: Option[] = [
  { value: '1-10', label: '1 to 10', icon: Users },
  { value: '11-50', label: '11 to 50', icon: Users },
  { value: '51-200', label: '51 to 200', icon: Building2 },
  { value: '201-500', label: '201 to 500', icon: Building2 },
  { value: '500+', label: '500+', icon: Building2 },
];

const hiringNeeds: Option[] = [
  { value: 'skilled-trades', label: 'Skilled trades', icon: Wrench },
  { value: 'freshers', label: 'Freshers', icon: GraduationCap },
  { value: 'bulk', label: 'Bulk hiring', icon: Users },
  { value: 'remote', label: 'Remote roles', icon: Wifi },
  { value: 'apprentices', label: 'Apprentices', icon: Handshake },
  { value: 'sales', label: 'Sales and support', icon: Banknote },
];

const trainerCategories: Option[] = [
  { value: 'IT', label: 'IT', icon: Monitor },
  { value: 'Technical', label: 'Technical trades', icon: Wrench },
  { value: 'Textile', label: 'Textile', icon: Scissors },
  { value: 'Service', label: 'Service sector', icon: Sparkles },
  { value: 'Green Energy', label: 'Green energy', icon: Sun },
  { value: 'Agriculture', label: 'Agriculture', icon: Sprout },
];

const trainerModes: Option[] = [
  { value: 'online', label: 'Online', icon: Wifi },
  { value: 'offline', label: 'In person', icon: MapPinned },
  { value: 'hybrid', label: 'Both', icon: Search },
];

const location: Step = {
  id: 'location',
  kind: 'location',
  title: 'Enable your location',
  subtitle: 'To show jobs, courses and schemes near you.',
};

export const stepsByRole: Record<UserRole, Step[]> = {
  candidate: [
    location,
    { id: 'goals', kind: 'multi', title: 'What brings you here?', subtitle: 'Pick everything that applies.', options: goals, min: 1 },
    { id: 'skills', kind: 'multi', title: 'What are you interested in?', subtitle: 'Pick skills to personalise your matches.', options: skillOptions, min: 3 },
    { id: 'education', kind: 'single', title: 'Your highest education', subtitle: 'This helps us filter jobs you qualify for.', options: education, min: 1 },
    { id: 'experience', kind: 'single', title: 'How much experience do you have?', subtitle: 'Fresher is a perfectly good answer.', options: experienceOptions, min: 1 },
    { id: 'jobTypes', kind: 'multi', title: 'What kind of work suits you?', subtitle: 'Choose one or more.', options: jobTypes, min: 1 },
    { id: 'languages', kind: 'multi', title: 'Which languages do you speak?', subtitle: 'Employers see this on your profile.', options: languageOptions, min: 1 },
    { id: 'intro', kind: 'intro', title: 'Introduce yourself', subtitle: 'One line is enough. Employers read this first.' },
  ],
  company: [
    location,
    { id: 'industry', kind: 'single', title: 'Which industry are you in?', subtitle: 'Candidates browse companies by industry.', options: industries, min: 1 },
    { id: 'size', kind: 'single', title: 'How big is your team?', subtitle: 'Number of employees.', options: companySizes, min: 1 },
    { id: 'hiring', kind: 'multi', title: 'What are you hiring for?', subtitle: 'We will surface matching candidates first.', options: hiringNeeds, min: 1 },
    { id: 'skills', kind: 'multi', title: 'Which skills do you need most?', subtitle: 'Pick at least 3.', options: skillOptions, min: 3 },
    { id: 'intro', kind: 'intro', title: 'Describe your company', subtitle: 'A short note candidates will see.' },
  ],
  trainer: [
    location,
    { id: 'categories', kind: 'multi', title: 'What do you teach?', subtitle: 'Pick your course categories.', options: trainerCategories, min: 1 },
    { id: 'skills', kind: 'multi', title: 'Which skills can you train?', subtitle: 'Pick at least 3.', options: skillOptions, min: 3 },
    { id: 'mode', kind: 'single', title: 'How do you teach?', subtitle: 'You can change this per course later.', options: trainerModes, min: 1 },
    { id: 'languages', kind: 'multi', title: 'Languages you teach in', subtitle: 'Learners filter courses by language.', options: languageOptions, min: 1 },
    { id: 'intro', kind: 'intro', title: 'Tell learners about you', subtitle: 'Your background in a couple of lines.' },
  ],
  admin: [],
};

export interface Answers {
  location?: { city: string; district: string; state: string; pincode: string };
  intro?: { title: string; about: string };
  [key: string]: unknown;
}
