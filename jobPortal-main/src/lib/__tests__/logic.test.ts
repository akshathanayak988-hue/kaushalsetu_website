/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from 'vitest';
import { matchJob, MIN_WEIGHT } from '../matching';
import { analyzeRules, coerceAnalysis } from '../analysis';
import { recommendResources } from '../recommend';
import { DEFAULT_FILTERS, jobPassesFilters, freshness } from '../jobFilters';
import { EMPTY_CANDIDATE, profileCompletion } from '../profile';
import { classifyJob, normalizeSkills, findPlace } from '../../../supabase/functions/_shared/taxonomy';
import type { Job, LearningResource } from '../types';

const job = (o: Partial<Job> = {}): Job => ({
  id: '1', title: 'Tailor', description: 'Stitching and tailoring work. 10th pass. 2 years experience.', city: 'Moodbidri', district: 'Dakshina Kannada',
  job_type: 'full-time', required_skills: [], salary_min: 12000, salary_max: 15000, source: 'occupee', status: 'open',
  company_id: null, experience_required: null, created_at: new Date().toISOString(), ...o,
} as unknown as Job);
const cand = { ...EMPTY_CANDIDATE, city: 'Moodbidri', district: 'Dakshina Kannada', skills: ['Tailoring'], interests: ['tailoring'], educationLevel: '12th Pass', experienceYears: 3, languages: ['Kannada'] };

describe('taxonomy', () => {
  it('normalises legacy skills', () => expect(normalizeSkills(['Electrician'])).toContain('Electrical work'));
  it('finds places', () => expect(findPlace('Moodbidri, Karnataka')?.name).toBe('Moodbidri'));
  it('classifies', () => expect(classifyJob('Tailor', 'stitching 10th pass').category).toBe('tailoring'));
});

describe('matching', () => {
  it('scores a good local match highly with a breakdown', () => {
    const r = matchJob(job(), cand);
    expect(r.score).not.toBeNull();
    expect(r.score!).toBeGreaterThan(70);
    expect(r.components.length).toBeGreaterThan(2);
  });
  it('returns null when there is too little info', () => {
    const r = matchJob(job({ city: null, location_text: null, district: null } as any), { ...EMPTY_CANDIDATE });
    expect(r.score).toBeNull();
    expect(MIN_WEIGHT).toBe(40);
  });
  it('scores far unrelated job lower', () => {
    const far = matchJob(job({ title: 'Driver', description: 'Driving licence required', city: 'Bengaluru' } as any), cand);
    expect(far.score === null || far.score < matchJob(job(), cand).score!).toBe(true);
  });
});

describe('filters', () => {
  it('default passes everything', () => expect(jobPassesFilters(job(), DEFAULT_FILTERS)).toBe(true));
  it('title search', () => {
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, q: 'tail' })).toBe(true);
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, q: 'driver' })).toBe(false);
  });
  it('location', () => {
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, location: 'Moodbidri' })).toBe(true);
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, location: 'Udupi' })).toBe(false);
  });
  it('salary', () => {
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, minSalary: 10000 })).toBe(true);
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, minSalary: 20000 })).toBe(false);
    expect(jobPassesFilters(job({ salary_min: 0, salary_max: 0 } as any), { ...DEFAULT_FILTERS, minSalary: 1000 })).toBe(false);
  });
  it('category', () => {
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, category: 'tailoring' })).toBe(true);
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, category: 'driving' })).toBe(false);
  });
  it('education: 10th job visible to 12th pass, graduate job hidden from 10th', () => {
    expect(jobPassesFilters(job(), { ...DEFAULT_FILTERS, education: '12th Pass' })).toBe(true);
    expect(jobPassesFilters(job({ education_required: 'Graduate' } as any), { ...DEFAULT_FILTERS, education: '10th Pass' })).toBe(false);
  });
  it('experience', () => {
    expect(jobPassesFilters(job({ experience_required: 0 } as any), { ...DEFAULT_FILTERS, experience: 'fresher' })).toBe(true);
    expect(jobPassesFilters(job({ experience_required: 3 } as any), { ...DEFAULT_FILTERS, experience: 'fresher' })).toBe(false);
    expect(jobPassesFilters(job({ experience_required: 3 } as any), { ...DEFAULT_FILTERS, experience: 'above2' })).toBe(true);
  });
  it('freshness labels stale', () => {
    const old = new Date(Date.now() - 20 * 86400000).toISOString();
    expect(freshness(job({ last_verified_at: old } as any)).level).toBe('stale');
  });
});

describe('analysis', () => {
  it('rule-based analysis uses only profile data', () => {
    const a = analyzeRules(cand);
    expect(a.summary).toMatch(/Tailoring|skill/);
    expect(a.suitableCategories[0].id).toBe('tailoring');
    expect(a.skillsToLearn.every((s) => !normalizeSkills(cand.skills).includes(s.skill))).toBe(true);
    expect(a.roadmap).toHaveLength(3);
  });
  it('empty profile does not crash', () => expect(() => analyzeRules(EMPTY_CANDIDATE)).not.toThrow());
  it('coerceAnalysis rejects junk', () => { expect(coerceAnalysis(null)).toBeNull(); expect(coerceAnalysis({})).toBeNull(); });
  it('completion', () => expect(profileCompletion(EMPTY_CANDIDATE).percent).toBe(0));
});

describe('recommend', () => {
  const res = (o: Partial<LearningResource>): LearningResource => ({ id: 'x', title: 'T', platform: 'P', url: 'https://e.com', cost_type: 'free', skills: [], languages: ['English'], entry_level: true, ...o } as any);
  it('only recommends resources that teach something relevant, best first', () => {
    const ctx = { skills: [], skillsToLearn: ['Computer basics'], learnInterests: [], categoryIds: [], languages: ['Kannada', 'English'], entryLevel: true };
    const out = recommendResources([res({ id: 'a', skills: ['Computer basics'] }), res({ id: 'b', skills: ['Cooking'] })], ctx);
    expect(out.map((o) => o.resource.id)).toEqual(['a']);
    expect(out[0].reasons.length).toBeGreaterThan(0);
  });
});

import { formatJobSalary, monthlySalaryTop } from '../jobFilters';
describe('salary', () => {
  it('monthly external', () => expect(formatJobSalary(job())).toBe('₹12,000 – ₹15,000 per month'));
  it('annual employer values are converted', () => expect(monthlySalaryTop(job({ source: 'employer', salary_min: 240000, salary_max: 360000 } as any))).toBe(30000));
  it('none', () => expect(formatJobSalary(job({ salary_min: 0, salary_max: 0 } as any))).toBe('Salary not disclosed'));
});

import { dedupeJobs, moodbidriRank } from '../jobFilters';
describe('dedupeJobs and Moodbidri priority', () => {
  const a = (o: Partial<Job>) => job({ title: 'Sales Advisor', company_name: 'Acme', city: 'Mangaluru', source: 'jobfeed', apply_url: 'https://a.example/1', ...o });
  it('merges the same title, employer and town across sources, keeping one with an apply link', () => {
    const out = dedupeJobs([a({ id: '1' }), a({ id: '2', source: 'occupee', apply_url: 'https://o.example/2' })]);
    expect(out).toHaveLength(1);
  });
  it('prefers an employer-posted copy over an outside copy', () => {
    const out = dedupeJobs([a({ id: '1' }), a({ id: '2', source: 'employer', apply_url: null })]);
    expect(out.map((j) => j.id)).toEqual(['2']);
  });
  it('never merges different towns, so Mangaluru is not folded into Moodbidri', () => {
    expect(dedupeJobs([a({ id: '1', city: 'Mangaluru' }), a({ id: '2', city: 'Moodbidri', source: 'occupee' })])).toHaveLength(2);
  });
  it('never merges listings that have no employer name', () => {
    expect(dedupeJobs([a({ id: '1', company_name: null }), a({ id: '2', company_name: null, source: 'occupee' })])).toHaveLength(2);
  });
  it('ranks Moodbidri first, then towns by distance: nearby, Mangaluru, Udupi, unknown last', () => {
    const r = (city: string | null, loc: string | null = null) => moodbidriRank(a({ city, location_text: loc }));
    expect(r('Moodbidri')).toBe(0);
    expect(r(null, 'Paladka, Moodbidri Taluk')).toBe(0);
    expect(r('Mangaluru', 'Mangalore, Dakshin Kannada')).toBeGreaterThan(0);
    expect(r('Kinnigoli')).toBeLessThan(r('Mangaluru'));
    expect(r('Mangaluru')).toBeLessThan(r('Udupi'));
    expect(r(null, 'Location not stated')).toBe(1000);
  });
});

import { occupeeToJob, occupeeSalary, normalizeJobType, isFeedJobId } from '../occupee';
describe('Occupee mapping (shape taken from the real API response)', () => {
  const raw = {
    id: 'hvac-technician-mangalore', title: 'HVAC Technician', company: 'Occupee (recruiting for a confidential client)', location: 'Mangalore', state: 'Karnataka',
    job_type: 'contract', category: 'Facilities', salary: { min: 40000, max: 70000, currency: 'INR', period: 'monthly', label: 'x' },
    experience: { min_years: 3, max_years: 7, label: '3-7 yrs', fresher_friendly: false }, summary: 's', description: 'Full text', responsibilities: ['Repair'], qualifications: ['ITI'],
    skills: ['Electrical work'], posted_date: '2026-12-23', valid_through: '2027-02-06', source: 'Occupee',
    source_url: 'https://occupee.com/jobs/x', apply_url: 'https://occupee.com/apply/x',
  };
  it('maps the fields and keeps the external links', () => {
    const j = occupeeToJob(raw)!;
    expect(j.id).toBe('occupee:hvac-technician-mangalore'); expect(isFeedJobId(j.id)).toBe(true);
    expect(j.source).toBe('occupee'); expect(j.apply_url).toBe('https://occupee.com/apply/x'); expect(j.source_url).toBe('https://occupee.com/jobs/x');
    expect(j.salary_min).toBe(40000); expect(j.salary_max).toBe(70000); expect(j.salary_disclosed).toBe(true);
    expect(j.experience_required).toBe(3); expect(j.job_type).toBe('contract'); expect(j.deadline).toContain('2027-02-06');
    expect(j.description).toContain('Full text'); expect(j.description).toContain('Responsibilities:'); expect(j.description_is_summary).toBe(false);
  });
  it('labels Mangalore as Mangaluru and never as Moodbidri', () => {
    const j = occupeeToJob(raw)!; expect(j.city).toBe('Mangaluru'); expect(j.city).not.toBe('Moodbidri'); expect(j.location_text).toBe('Mangalore, Karnataka');
  });
  it('drops jobs outside our towns and jobs without id or title', () => {
    expect(occupeeToJob({ ...raw, location: 'Guwahati' })).toBeNull();
    expect(occupeeToJob({ ...raw, id: '' })).toBeNull(); expect(occupeeToJob({ ...raw, title: '' })).toBeNull();
  });
  it('treats fresher-friendly as 0 years and missing salary as not disclosed', () => {
    const j = occupeeToJob({ ...raw, salary: null, experience: { min_years: 0, fresher_friendly: true } })!;
    expect(j.experience_required).toBe(0); expect(j.salary_disclosed).toBe(false); expect(j.salary_max).toBe(0);
  });
  it('does not guess non-monthly or non-rupee pay', () => {
    expect(occupeeSalary({ min: 500, max: 900, currency: 'INR', period: 'hourly' }).disclosed).toBe(false);
    expect(occupeeSalary({ min: 5000, max: 9000, currency: 'USD', period: 'monthly' }).disclosed).toBe(false);
  });
  it('rejects unsafe links', () => {
    const j = occupeeToJob({ ...raw, apply_url: 'javascript:alert(1)', source_url: 'https://occupee.com/jobs/x' })!;
    expect(j.apply_url).toBe('https://occupee.com/jobs/x');
  });
  it('normalizes job type text', () => { expect(normalizeJobType('Full_time')).toBe('full-time'); expect(normalizeJobType(null)).toBe('full-time'); expect(normalizeJobType('Part time')).toBe('part-time'); expect(normalizeJobType('Internship')).toBe('internship'); expect(normalizeJobType('temporary')).toBe('contract'); expect(normalizeJobType('freelance')).toBe('contract'); });
});

import { occupeeRow } from '../../../supabase/functions/_shared/occupee_map';
describe('Occupee stored row', () => {
  const base = { id: 'a-b', title: 'Cashier', company: 'X', location: 'Udupi', state: 'Karnataka', source_url: 'https://occupee.com/jobs/a-b', apply_url: 'https://occupee.com/apply/a-b' };
  it('builds a database row with the source set and the links kept', () => {
    const r = occupeeRow(base, '2026-12-24T00:00:00.000Z')!;
    expect(r.source).toBe('occupee'); expect(r.external_id).toBe('a-b'); expect(r.status).toBe('open'); expect(r.city).toBe('Udupi'); expect(r.apply_url).toBe(base.apply_url);
  });
  it('skips a listing that has no usable apply or source link', () => {
    expect(occupeeRow({ ...base, apply_url: 'javascript:alert(1)', source_url: '' }, '2026-12-24T00:00:00.000Z')).toBeNull();
  });
});


import { computeSkillGap, coursesForSkill, withCourses } from '../skillGap';
import { EXTRA, fillText } from '../i18nExtra';
describe('skill gap from real jobs', () => {
  const j = (o: Partial<Job>) => job({ status: 'open', source: 'occupee', ...o });
  const jobs = [
    j({ id: 'a', title: 'Accounts Assistant', description: 'Tally and billing work', required_skills: ['Tally', 'Accounting'] }),
    j({ id: 'b', title: 'Accounts Clerk', description: 'Tally entry', required_skills: ['Tally'] }),
    j({ id: 'c', title: 'Tailor', description: 'stitching', required_skills: ['Tailoring and stitching'] }),
    j({ id: 'd', title: 'Closed job', status: 'closed', required_skills: ['Welding'] }),
    j({ id: 'e', title: 'Manager', description: 'Postgraduate degree', education_required: 'Postgraduate', required_skills: ['Management'] }),
  ];
  it('counts skills the person lacks, most asked first, and skips closed jobs', () => {
    const g = computeSkillGap(jobs, { skills: ['Tailoring and stitching'], educationLevel: '10th Pass' });
    expect(g.items[0].skill).toBe('Tally'); expect(g.items[0].jobs).toBe(2);
    expect(g.items.map((i) => i.skill)).not.toContain('Welding');           // closed job
    expect(g.items.map((i) => i.skill)).not.toContain('Tailoring and stitching'); // already has it
  });
  it('leaves out jobs that ask for more education than the person has', () => {
    const g = computeSkillGap(jobs, { skills: [], educationLevel: '10th Pass' });
    expect(g.items.map((i) => i.skill)).not.toContain('Management');
    expect(g.considered).toBe(3);
  });
  it('counts every open job when the education level is unknown', () => {
    expect(computeSkillGap(jobs, { skills: [], educationLevel: '' }).considered).toBe(4);
  });
  it('attaches only courses that really teach the skill, and none otherwise', () => {
    const res = [
      { id: 'r1', title: 'Tally course', provider: 'P', url: 'https://x.example', kind: 'course', cost_type: 'free', skills: ['Tally'], entry_level: true },
      { id: 'r2', title: 'Other', provider: 'P', url: 'https://y.example', kind: 'course', cost_type: 'free', skills: ['Welding'], entry_level: true },
    ] as unknown as LearningResource[];
    expect(coursesForSkill(res, 'Tally').map((r) => r.id)).toEqual(['r1']);
    const g = withCourses(computeSkillGap(jobs, { skills: [], educationLevel: '10th Pass' }), res);
    expect(g.items.find((i) => i.skill === 'Tally')!.courses).toHaveLength(1);
    expect(g.items.find((i) => i.skill === 'Tailoring and stitching')!.courses).toHaveLength(0);
  });
});

describe('translations', () => {
  const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
  it('has Hindi and Kannada for every extra sentence, with the same placeholders', () => {
    for (const [en, t] of Object.entries(EXTRA)) {
      expect(t.hi.trim(), en).not.toBe(''); expect(t.kn.trim(), en).not.toBe('');
      expect(holes(t.hi), `hi: ${en}`).toBe(holes(en)); expect(holes(t.kn), `kn: ${en}`).toBe(holes(en));
    }
  });
  it('fills placeholders', () => { expect(fillText('{n} of {m}', { n: 2, m: 5 })).toBe('2 of 5'); });
});

import { whatsappShareUrl } from '../share';
describe('WhatsApp share link', () => {
  it('builds a wa.me link with the job and its page on this site', () => {
    const u = new URL(whatsappShareUrl({ id: 'abc', title: 'Tailor', company_name: 'Acme', city: 'Moodbidri' }, 'https://site.in/'));
    expect(u.origin + u.pathname).toBe('https://wa.me/');
    expect(u.searchParams.get('text')).toBe('Tailor at Acme, Moodbidri\nhttps://site.in/jobs/abc');
  });
  it('encodes feed job ids and copes with a missing employer or town', () => {
    const t = new URL(whatsappShareUrl({ id: 'occupee:hvac-1', title: 'Driver', company_name: null, city: '' }, 'http://localhost:5173')).searchParams.get('text');
    expect(t).toBe('Driver\nhttp://localhost:5173/jobs/occupee%3Ahvac-1');
  });
});
