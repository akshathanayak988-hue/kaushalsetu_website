import { ExternalLink, Clock, BadgeCheck, Languages } from 'lucide-react';
import type { LearningProgress, LearningResource } from '@/lib/types';
import { cn } from '@/lib/utils';
import { safeUrl } from '@/lib/safe';

const COST = { free: 'Free', freemium: 'Free to learn, certificate may cost', paid: 'Paid', varies: 'Cost varies' } as const;
const COST_STYLE = { free: 'bg-success-50 text-success-700', freemium: 'bg-success-50 text-success-700', paid: 'bg-accent-100 text-accent-800', varies: 'bg-gray-100 text-gray-700' } as const;

interface Props {
  resource: LearningResource;
  reasons?: string[];
  status?: LearningProgress['status'];
  onStatus?: (s: LearningProgress['status'] | null) => void;
}

export default function ResourceCard({ resource: r, reasons, status, onStatus }: Props) {
  return (
    <article className="card flex flex-col gap-3 !p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-gray-900 dark:text-white">{r.title}</h3>
          <p className="text-sm text-gray-500">{r.provider}{r.kind === 'training_centre' ? ' · Find a training centre' : ''}</p>
        </div>
        <span className={cn('badge shrink-0', COST_STYLE[r.cost_type])}>{COST[r.cost_type]}</span>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-300">{r.description}</p>
      {r.cost_note && <p className="text-xs text-gray-500">{r.cost_note}</p>}
      {r.skills.length > 0 && <div className="flex flex-wrap gap-1.5">{r.skills.map((s) => <span key={s} className="badge bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400">{s}</span>)}</div>}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        {r.duration_text && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {r.duration_text}</span>}
        {r.certificate && <span className="flex items-center gap-1"><BadgeCheck className="h-3.5 w-3.5" /> Certificate available</span>}
        {r.languages.length > 0 && <span className="flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {r.languages.join(', ')}</span>}
        <span title={r.verification_note}>{r.url_verified ? `Link checked ${r.verified_on}` : 'Link not opened in our last check'}</span>
      </div>
      {reasons && reasons.length > 0 && (
        <div className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-800/60"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Why recommended</p>
          <ul className="list-disc space-y-0.5 pl-4 text-gray-700 dark:text-gray-300">{reasons.map((x) => <li key={x}>{x}</li>)}</ul></div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {safeUrl(r.url) && <a href={safeUrl(r.url)!} target="_blank" rel="noopener noreferrer" className="btn-primary !px-4 !py-2">Open course <ExternalLink className="h-4 w-4" /></a>}
        {onStatus && (
          <select aria-label="Learning status" className="input-field !w-auto !py-2" value={status ?? ''} onChange={(e) => onStatus((e.target.value || null) as LearningProgress['status'] | null)}>
            <option value="">Not started</option><option value="saved">Saved</option><option value="in_progress">In progress</option><option value="completed">Completed</option>
          </select>
        )}
      </div>
    </article>
  );
}
