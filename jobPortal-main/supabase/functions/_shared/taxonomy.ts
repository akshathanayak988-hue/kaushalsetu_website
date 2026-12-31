/**
 * Shared taxonomy for KaushalSetu: skill catalogue, job categories, places, and a
 * rule-based job classifier. This file has NO imports so it runs unchanged in the
 * browser (Vite) and in Supabase Edge Functions (Deno).
 *
 * Everything inferred from a job's free text is a keyword rule, not AI. Fields that
 * cannot be inferred are returned as null; callers must show "Not specified".
 */

// ---------------------------------------------------------------- skills
export interface SkillGroup { category: string; skills: string[] }

export const SKILL_CATALOG: SkillGroup[] = [
  { category: 'Textile & Tailoring', skills: ['Tailoring and stitching', 'Embroidery and alterations'] },
  { category: 'Food & Hospitality', skills: ['Cooking', 'Baking', 'Hospitality service', 'Cleaning and housekeeping'] },
  { category: 'Retail & Sales', skills: ['Shop assistance', 'Sales', 'Customer service', 'Cash handling and billing'] },
  { category: 'Office & Computer', skills: ['Computer basics', 'MS Office', 'Typing', 'Data entry', 'Accounting', 'Tally', 'Reception and front office'] },
  { category: 'Technical Trades', skills: ['Plumbing', 'Electrical work', 'Welding', 'Carpentry', 'Mobile repair', 'Factory and machine operation'] },
  { category: 'Transport & Security', skills: ['Driving', 'Delivery and logistics', 'Security services'] },
  { category: 'Agriculture', skills: ['Farming', 'Gardening'] },
  { category: 'Personal Services', skills: ['Beauty and salon services'] },
  { category: 'Education & Creative', skills: ['Teaching', 'Graphic design'] },
  { category: 'Technology & Marketing', skills: ['Programming', 'Digital marketing'] },
  { category: 'Soft Skills', skills: ['Communication', 'Spoken English', 'Management', 'Teamwork'] },
];

export const ALL_SKILLS: string[] = SKILL_CATALOG.flatMap((g) => g.skills);

/** Older skill names (from the first version of the app) -> canonical names. */
const SKILL_ALIASES: Record<string, string> = {
  'tailoring': 'Tailoring and stitching', 'stitching': 'Tailoring and stitching',
  'electrician': 'Electrical work', 'electrical': 'Electrical work',
  'plumber': 'Plumbing',
  'computer basics': 'Computer basics', 'data entry': 'Data entry',
  'tally accounting': 'Tally', 'accountant': 'Accounting',
  'beauty & wellness': 'Beauty and salon services', 'beauty and wellness': 'Beauty and salon services',
  'mobile repair': 'Mobile repair',
  'driving (lmv)': 'Driving', 'driver': 'Driving',
  'cooking & bakery': 'Cooking', 'cooking and bakery': 'Cooking',
  'spoken english': 'Spoken English',
  'solar panel installation': 'Electrical work',
  'organic farming': 'Farming',
  'cleaning & housekeeping': 'Cleaning and housekeeping',
  'microsoft office': 'MS Office', 'ms-office': 'MS Office', 'excel': 'MS Office',
  'customer care': 'Customer service',
  'security guard': 'Security services',
  'delivery': 'Delivery and logistics',
};

const CANON_BY_LOWER = new Map(ALL_SKILLS.map((s) => [s.toLowerCase(), s]));

/** Map any user/legacy/custom skill string to the canonical catalogue name when one exists. */
export function normalizeSkill(raw: string): string {
  const t = raw.trim().replace(/\s+/g, ' ');
  const key = t.toLowerCase();
  return CANON_BY_LOWER.get(key) ?? SKILL_ALIASES[key] ?? t;
}

export function normalizeSkills(list: string[]): string[] {
  return [...new Set(list.map(normalizeSkill).filter(Boolean))];
}

/** Keywords that indicate a skill inside a job title/description (whole-word, case-insensitive). */
export const SKILL_KEYWORDS: Record<string, string[]> = {
  'Tailoring and stitching': ['tailor', 'tailoring', 'stitching', 'stitch', 'sewing', 'seamstress', 'garment', 'boutique'],
  'Embroidery and alterations': ['embroidery', 'alteration', 'alterations'],
  'Cooking': ['cook', 'chef', 'kitchen', 'catering', 'tandoor'],
  'Baking': ['baker', 'bakery', 'baking'],
  'Hospitality service': ['hotel', 'restaurant', 'waiter', 'steward', 'room service', 'hospitality', 'bartender'],
  'Cleaning and housekeeping': ['housekeeping', 'house keeping', 'cleaner', 'cleaning', 'janitor', 'sweeper', 'maid'],
  'Shop assistance': ['shop', 'store', 'supermarket', 'showroom', 'counter', 'salesman', 'stock', 'inventory'],
  'Sales': ['sales', 'selling', 'business development', 'field sales'],
  'Customer service': ['customer service', 'customer support', 'customer care', 'telecaller', 'helpdesk', 'call centre', 'call center'],
  'Cash handling and billing': ['cashier', 'billing', 'cash counter'],
  'Computer basics': ['computer', 'computer operator', 'internet', 'email'],
  'MS Office': ['ms office', 'excel', 'microsoft office', 'powerpoint', 'ms word'],
  'Typing': ['typing', 'typist'],
  'Data entry': ['data entry', 'data operator', 'back office', 'mis executive'],
  'Accounting': ['accountant', 'accounts', 'bookkeeping', 'gst', 'tax', 'accounting'],
  'Tally': ['tally'],
  'Reception and front office': ['receptionist', 'reception', 'front office', 'front desk'],
  'Plumbing': ['plumber', 'plumbing', 'pipe fitter'],
  'Electrical work': ['electrician', 'electrical', 'wiring', 'wireman'],
  'Welding': ['welder', 'welding', 'fabricator', 'fabrication'],
  'Carpentry': ['carpenter', 'carpentry', 'woodwork', 'furniture'],
  'Mobile repair': ['mobile repair', 'phone repair', 'mobile technician', 'smartphone repair'],
  'Factory and machine operation': ['factory', 'machine operator', 'production', 'assembly', 'cnc', 'manufacturing', 'packing', 'plant operator'],
  'Driving': ['driver', 'driving', 'lmv', 'chauffeur'],
  'Delivery and logistics': ['delivery', 'courier', 'rider', 'logistics', 'warehouse', 'loader', 'packer'],
  'Security services': ['security guard', 'security', 'watchman', 'guard'],
  'Farming': ['farm', 'farming', 'agriculture', 'agricultural', 'crop', 'plantation', 'arecanut', 'rubber tapping'],
  'Gardening': ['garden', 'gardener', 'gardening', 'landscaping', 'nursery'],
  'Beauty and salon services': ['beautician', 'beauty', 'salon', 'hair', 'makeup', 'spa', 'barber', 'cosmetology'],
  'Teaching': ['teacher', 'tutor', 'lecturer', 'faculty', 'instructor', 'teaching'],
  'Graphic design': ['graphic designer', 'graphic design', 'photoshop', 'canva', 'illustrator', 'coreldraw'],
  'Programming': ['developer', 'programmer', 'software engineer', 'coding', 'python', 'javascript', 'java'],
  'Digital marketing': ['digital marketing', 'seo', 'social media', 'content marketing'],
  'Communication': ['communication', 'communication skills'],
  'Spoken English': ['spoken english', 'english speaking', 'fluent english'],
  'Management': ['manager', 'supervisor', 'team lead', 'management'],
  'Teamwork': ['team player', 'teamwork'],
};

// ---------------------------------------------------------------- categories
export interface JobCategory {
  id: string;
  label: string;
  /** Title keywords (weight 3) / description keywords (weight 1). */
  keywords: string[];
  /** Skills that usually go with this kind of work. */
  skills: string[];
}

export const JOB_CATEGORIES: JobCategory[] = [
  { id: 'tailoring', label: 'Tailoring & Garments', keywords: ['tailor', 'tailoring', 'stitching', 'sewing', 'seamstress', 'garment', 'boutique'], skills: ['Tailoring and stitching'] },
  { id: 'retail_sales', label: 'Retail, Shop & Sales', keywords: ['shop', 'store', 'supermarket', 'showroom', 'salesman', 'sales executive', 'sales assistant', 'sales', 'cashier', 'retail', 'counter'], skills: ['Shop assistance', 'Sales', 'Customer service'] },
  { id: 'office_computer', label: 'Office & Computer', keywords: ['data entry', 'office assistant', 'computer operator', 'back office', 'typist', 'office', 'clerk', 'administrative'], skills: ['Data entry', 'Computer basics', 'MS Office', 'Typing'] },
  { id: 'front_office', label: 'Reception & Front Office', keywords: ['receptionist', 'reception', 'front office', 'front desk'], skills: ['Reception and front office', 'Communication', 'Customer service'] },
  { id: 'delivery_logistics', label: 'Delivery & Logistics', keywords: ['delivery', 'courier', 'rider', 'logistics', 'warehouse', 'loader', 'packer'], skills: ['Delivery and logistics', 'Driving'] },
  { id: 'skilled_trades', label: 'Skilled Trades (Electrician, Plumber, Carpenter, Welder)', keywords: ['electrician', 'plumber', 'carpenter', 'welder', 'wireman', 'fitter', 'mechanic', 'technician', 'mason'], skills: ['Electrical work', 'Plumbing', 'Carpentry', 'Welding'] },
  { id: 'hospitality', label: 'Hotel & Restaurant', keywords: ['hotel', 'restaurant', 'waiter', 'steward', 'cook', 'chef', 'kitchen', 'housekeeping', 'canteen', 'bakery'], skills: ['Hospitality service', 'Cooking', 'Cleaning and housekeeping'] },
  { id: 'accounting', label: 'Accounting & Finance', keywords: ['accountant', 'accounts', 'bookkeeping', 'tally', 'gst', 'finance', 'billing'], skills: ['Accounting', 'Tally', 'MS Office'] },
  { id: 'teaching', label: 'Teaching & Training', keywords: ['teacher', 'tutor', 'lecturer', 'faculty', 'instructor', 'trainer'], skills: ['Teaching', 'Communication'] },
  { id: 'driving', label: 'Driving', keywords: ['driver', 'chauffeur', 'driving'], skills: ['Driving'] },
  { id: 'security', label: 'Security', keywords: ['security guard', 'security', 'watchman', 'guard'], skills: ['Security services'] },
  { id: 'factory', label: 'Factory & Manufacturing', keywords: ['factory', 'machine operator', 'production', 'assembly', 'manufacturing', 'plant', 'helper', 'operator'], skills: ['Factory and machine operation'] },
  { id: 'beauty', label: 'Beauty & Wellness', keywords: ['beautician', 'beauty', 'salon', 'barber', 'makeup', 'spa', 'cosmetology'], skills: ['Beauty and salon services'] },
  { id: 'agriculture', label: 'Agriculture & Gardening', keywords: ['farm', 'agriculture', 'agricultural', 'gardener', 'plantation', 'nursery', 'arecanut'], skills: ['Farming', 'Gardening'] },
  { id: 'it_digital', label: 'IT & Digital', keywords: ['developer', 'programmer', 'software', 'web', 'digital marketing', 'graphic designer', 'seo', 'it support'], skills: ['Programming', 'Digital marketing', 'Graphic design'] },
  { id: 'other', label: 'Other', keywords: [], skills: [] },
];

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(JOB_CATEGORIES.map((c) => [c.id, c.label]));

// ---------------------------------------------------------------- education
export const EDUCATION_LEVELS = ['Below 10th', '10th Pass', '12th Pass', 'ITI / Diploma', 'Graduate', 'Postgraduate'] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export function educationRank(level: string | null | undefined): number | null {
  if (!level) return null;
  const i = EDUCATION_LEVELS.indexOf(level as EducationLevel);
  return i >= 0 ? i : null;
}

// ---------------------------------------------------------------- places
export interface Place { name: string; district: string; lat: number; lng: number }

/** Approximate town-centre coordinates (to a few km) used only for rough distance tiers. */
export const PLACES: Place[] = [
  { name: 'Moodbidri', district: 'Dakshina Kannada', lat: 13.0684, lng: 74.9970 },
  { name: 'Mangaluru', district: 'Dakshina Kannada', lat: 12.9141, lng: 74.8560 },
  { name: 'Bajpe', district: 'Dakshina Kannada', lat: 12.9800, lng: 74.8900 },
  { name: 'Kinnigoli', district: 'Dakshina Kannada', lat: 13.0700, lng: 74.8700 },
  { name: 'Mulki', district: 'Dakshina Kannada', lat: 13.0900, lng: 74.7900 },
  { name: 'Surathkal', district: 'Dakshina Kannada', lat: 12.9900, lng: 74.8000 },
  { name: 'Ullal', district: 'Dakshina Kannada', lat: 12.8000, lng: 74.8500 },
  { name: 'Bantwal', district: 'Dakshina Kannada', lat: 12.8900, lng: 75.0300 },
  { name: 'Belthangady', district: 'Dakshina Kannada', lat: 13.0000, lng: 75.3000 },
  { name: 'Puttur', district: 'Dakshina Kannada', lat: 12.7700, lng: 75.2000 },
  { name: 'Karkala', district: 'Udupi', lat: 13.2144, lng: 74.9925 },
  { name: 'Padubidri', district: 'Udupi', lat: 13.1400, lng: 74.7700 },
  { name: 'Udupi', district: 'Udupi', lat: 13.3409, lng: 74.7421 },
];

/** Alternative spellings seen in the wild. */
const PLACE_ALIASES: Record<string, string> = {
  mudbidri: 'Moodbidri', mudabidri: 'Moodbidri', moodabidri: 'Moodbidri', moodbidre: 'Moodbidri',
  mangalore: 'Mangaluru', mangaluru: 'Mangaluru',
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Find the first known place mentioned in free text. */
export function findPlace(text: string | null | undefined): Place | null {
  if (!text) return null;
  const t = ` ${norm(text)} `;
  for (const [alias, name] of Object.entries(PLACE_ALIASES)) {
    if (t.includes(` ${alias} `)) return PLACES.find((p) => p.name === name) ?? null;
  }
  for (const p of PLACES) if (t.includes(` ${norm(p.name)} `)) return p;
  return null;
}

export function distanceKm(a: Place, b: Place): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------------------------------------------------------------- languages
export const LANGUAGES = ['Kannada', 'English', 'Hindi', 'Tulu', 'Konkani', 'Malayalam', 'Tamil', 'Telugu', 'Marathi', 'Urdu', 'Beary'];

export function detectLanguages(text: string): string[] {
  const t = text.toLowerCase();
  return LANGUAGES.filter((l) => new RegExp(`\\b${l.toLowerCase()}\\b`).test(t));
}

// ---------------------------------------------------------------- classifier
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (text: string, kw: string) => new RegExp(`(^|[^a-z])${esc(kw)}([^a-z]|$)`).test(text);

export function inferSkills(title: string, description: string): string[] {
  const text = `${title} ${description}`.toLowerCase();
  const found: string[] = [];
  for (const [skill, kws] of Object.entries(SKILL_KEYWORDS)) {
    if (kws.some((k) => hasWord(text, k))) found.push(skill);
  }
  return found;
}

export function inferCategory(title: string, description: string): string {
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  let best = 'other';
  let bestScore = 0;
  for (const c of JOB_CATEGORIES) {
    let score = 0;
    for (const k of c.keywords) {
      if (hasWord(t, k)) score += 3;
      else if (hasWord(d, k)) score += 1;
    }
    if (score > bestScore) { best = c.id; bestScore = score; }
  }
  return best;
}

/** Lowest education level the text asks for, or null when the text does not say. */
export function inferEducation(text: string): EducationLevel | null {
  const t = text.toLowerCase();
  const found: EducationLevel[] = [];
  if (/\b(post ?graduate|master'?s|mba|m\.?com|m\.?sc|m\.?a\.?)\b/.test(t)) found.push('Postgraduate');
  if (/\b(graduate|graduation|degree|b\.?com|bba|bca|b\.?sc|b\.?tech|b\.?e\.?)\b/.test(t)) found.push('Graduate');
  if (/\b(iti|diploma|polytechnic)\b/.test(t)) found.push('ITI / Diploma');
  if (/\b(12th|puc|hsc|plus two|\+2|intermediate)\b/.test(t)) found.push('12th Pass');
  if (/\b(10th|sslc|matric|tenth)\b/.test(t)) found.push('10th Pass');
  if (found.length === 0) return null;
  return found.sort((a, b) => (educationRank(a) ?? 0) - (educationRank(b) ?? 0))[0];
}

/** Minimum years of experience the text asks for, or null when it does not say. */
export function inferExperienceYears(text: string): number | null {
  const t = text.toLowerCase();
  if (/\bfreshers?\b|no experience|0 ?years?/.test(t)) return 0;
  const m = t.match(/(\d{1,2})\s*(?:\+|to|-|–)?\s*(?:\d{1,2})?\s*(?:years?|yrs?)\b/);
  return m ? Math.min(parseInt(m[1], 10), 30) : null;
}

export interface ClassifiedJob {
  category: string;
  skills: string[];
  education: EducationLevel | null;
  experienceYears: number | null;
  languages: string[];
}

export function classifyJob(title: string, description: string): ClassifiedJob {
  const category = inferCategory(title, description);
  const cat = JOB_CATEGORIES.find((c) => c.id === category);
  const explicit = inferSkills(title, description);
  // Category defaults are only added when text evidence exists for the category itself.
  const skills = [...new Set([...explicit, ...(category !== 'other' && explicit.length === 0 ? cat?.skills ?? [] : [])])];
  const full = `${title}. ${description}`;
  return {
    category,
    skills,
    education: inferEducation(full),
    experienceYears: inferExperienceYears(full),
    languages: detectLanguages(full),
  };
}
