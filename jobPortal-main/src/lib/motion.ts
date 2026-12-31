import { gsap } from 'gsap';

export { gsap };

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const ease = 'power3.out';
