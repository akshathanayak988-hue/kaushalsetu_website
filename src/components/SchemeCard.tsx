import { safeUrl } from '@/lib/safe';
import { ExternalLink, Award, FileText, MapPin } from 'lucide-react';
import type { Scheme } from '@/lib/types';

export default function SchemeCard({ scheme }: { scheme: Scheme }) {
  return (
    <div className="card animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-accent-100 text-accent-600">
          <Award className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">{scheme.name}</h3>
          {scheme.category && (
            <span className="badge bg-accent-50 text-accent-700 mt-1">{scheme.category}</span>
          )}
        </div>
      </div>

      <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{scheme.description}</p>

      {scheme.eligibility && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">Eligibility</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{scheme.eligibility}</p>
        </div>
      )}

      {scheme.benefits && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">Benefits</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{scheme.benefits}</p>
        </div>
      )}

      {scheme.documents_required.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1">
            <FileText className="h-3 w-3" /> Documents Required
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {scheme.documents_required.map((doc) => (
              <span key={doc} className="badge bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 text-[10px]">
                {doc}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-700">
        {scheme.state && (
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <MapPin className="h-3 w-3" /> {scheme.state}
          </span>
        )}
        {safeUrl(scheme.apply_link) && (
          <a
            href={safeUrl(scheme.apply_link)!}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700"
          >
            Apply <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
