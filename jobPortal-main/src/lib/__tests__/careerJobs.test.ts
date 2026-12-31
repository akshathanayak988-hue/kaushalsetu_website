import { expect, it } from 'vitest';
import { careerJobs } from '../careerJobs';
import type { CandidateData } from '../profile';
import type { Job } from '../types';

const job = (id: string, title: string, city: string, extra: Partial<Job> = {}) =>
  ({ id, title, city, description: title, status: 'open', source: 'occupee', required_skills: [], created_at: '2026-12-01', ...extra }) as unknown as Job;
const nobody = { skills: [], interests: [], languages: [], certifications: [], educationLevel: null, experienceYears: 0, city: '', district: '' } as unknown as CandidateData;

it('orders non-IT first, then by town, and drops expired jobs, with no formal education', () => {
  const out = careerJobs([
    job('it', 'Software developer', 'Moodbidri'),
    job('k', 'Shop assistant', 'Karkala'), job('u', 'Cook', 'Udupi'), job('m', 'Driver', 'Mangalore'), job('mo', 'Tailor', 'Moodbidri'),
    job('old', 'Cook', 'Moodbidri', { deadline: '2020-01-01' }),
  ], nobody);
  expect(out.map((x) => x.job.id)).toEqual(['mo', 'm', 'u', 'k', 'it']);
  expect(out[0].missing).toContain('Tailoring and stitching');
});
