import { MessageCircle } from 'lucide-react';
import type { Job } from '@/lib/types';
import { whatsappShareUrl } from '@/lib/share';
import { useLang } from '@/context/LanguageContext';

export default function WhatsAppShare({ job, compact = false }: { job: Pick<Job, 'id' | 'title' | 'company_name' | 'city'>; compact?: boolean }) {
  const { tx } = useLang();
  const label = tx('Share on WhatsApp');
  return (
    <a href={whatsappShareUrl(job, window.location.origin)} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
      className={compact ? 'text-gray-400 transition-colors hover:text-success-600' : 'btn-secondary mt-2 w-full'}>
      <MessageCircle className={compact ? 'h-5 w-5' : 'h-4 w-4'} />{!compact && <> {label}</>}
    </a>
  );
}
