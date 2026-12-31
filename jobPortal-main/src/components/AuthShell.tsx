import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Logo from '@/components/Logo';
import ParticleField from '@/components/ParticleField';
import WaterShimmer from '@/components/WaterShimmer';
import { gsap, ease, prefersReducedMotion } from '@/lib/motion';

const points = [
  { title: 'Jobs near you', body: 'Openings from approved local employers, ranked by how well your skills match.' },
  { title: 'Training that leads somewhere', body: 'Short courses with certificates, filtered to your district.' },
  { title: 'Government schemes', body: 'Find the ones you qualify for, with the documents you will need.' },
];

export default function AuthShell({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!root.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const arch = root.current!.querySelector<SVGPathElement>('[data-arch]');
      const len = arch?.getTotalLength() ?? 0;
      const tl = gsap.timeline({ defaults: { ease } });
      if (arch) {
        gsap.set(arch, { strokeDasharray: len, strokeDashoffset: len });
        tl.to(arch, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 0);
      }
      tl.from('[data-line]', { yPercent: 110, duration: 0.9, stagger: 0.12 }, 0.15)
        .from('[data-point]', { y: 18, opacity: 0, duration: 0.6, stagger: 0.1 }, 0.7)
        .from('[data-form]', { y: 22, opacity: 0, duration: 0.7 }, 0.25);
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} className="dark bg-scene relative isolate grid min-h-[100dvh] overflow-hidden text-gray-100 lg:grid-cols-[1.05fr_1fr]">
      <ParticleField className="-z-10" />
      <WaterShimmer className="-z-10" />
      <aside className="relative hidden overflow-hidden text-gray-50 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">

        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="KaushalSetu home">
            <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#f7f5f3" />
              <path d="M12 42c10-16 30-16 40 0" fill="none" stroke="#e27549" strokeWidth="6" strokeLinecap="round" />
              <path d="M20 42V30M44 42V30M32 42V24" stroke="#143a2d" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span className="font-display text-xl font-semibold">KaushalSetu</span>
          </Link>
        </div>

        <div className="relative max-w-xl">
          <h2 className="font-display text-5xl font-semibold leading-[1.05] xl:text-6xl">
            <span className="block overflow-hidden"><span data-line className="block">Where talent meets</span></span>
            <span className="block overflow-hidden"><span data-line className="block text-accent-400">opportunity.</span></span>
          </h2>
          <p className="mt-4 text-lg text-gray-300" lang="hi">कौशल पाएं। नौकरी पाएं।</p>
          <ul className="mt-10 space-y-5">
            {points.map((p) => (
              <li key={p.title} data-point className="border-l-2 border-accent-500/70 pl-4">
                <p className="font-semibold">{p.title}</p>
                <p className="mt-0.5 text-sm text-gray-300">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-gray-400">A bridge between local talent and local opportunity.</p>
      </aside>

      <main className="relative flex flex-col">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-8">
          <div className="rounded-md bg-gray-900/80 px-3 py-1.5 lg:invisible"><Logo /></div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div data-form className="w-full max-w-md rounded-xl border border-gray-800 bg-gray-900 p-6 sm:p-8">{children}</div>
        </div>
        <div className="px-5 pb-6 text-center sm:px-8">
          <Link to="/home" className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 underline-offset-4 hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white">
            Browse jobs without signing in <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
}
