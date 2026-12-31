import type { Job } from './types';

/** wa.me link that opens WhatsApp with a ready message: job title, employer, town and the job's page on this site. */
export function whatsappShareUrl(job: Pick<Job, 'id' | 'title' | 'company_name' | 'city'>, origin: string): string {
  const who = job.company_name ? ` at ${job.company_name}` : '';
  const where = job.city ? `, ${job.city}` : '';
  const text = `${job.title}${who}${where}\n${origin.replace(/\/$/, '')}/jobs/${encodeURIComponent(job.id)}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
