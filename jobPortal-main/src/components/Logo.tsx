import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-9 w-9', className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-primary-800 dark:fill-accent-500" />
      <path d="M12 42c10-16 30-16 40 0" fill="none" stroke="#e27549" strokeWidth="6" strokeLinecap="round" className="dark:stroke-gray-950" />
      <path d="M20 42V30M44 42V30M32 42V24" stroke="#f7f5f3" strokeWidth="5" strokeLinecap="round" className="dark:stroke-gray-950" />
    </svg>
  );
}

export default function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5', className)} aria-label="KaushalSetu home">
      <LogoMark />
      <span className="font-display text-xl font-semibold tracking-tight text-gray-900 dark:text-white">KaushalSetu</span>
    </Link>
  );
}
