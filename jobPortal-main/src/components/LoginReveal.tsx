import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLang } from '@/context/LanguageContext';
import ParticleField, { type FieldMode } from '@/components/ParticleField';

/**
 * Plays once right after the visitor chooses to sign in (email or Google). Not on a reload with a saved session.
 * A thin bridge line draws itself, grains gather along it, the tagline shows, then the scene zooms
 * through the grains into the site. About 4 seconds, no scrolling. Any tap or key skips it.
 */
export default function LoginReveal() {
  const { session } = useAuth();
  const { tx } = useLang();
  const [phase, setPhase] = useState<'off' | 'play' | 'fly' | 'out'>('off');
  const [lines, setLines] = useState(0);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!session) return;
    let t = 0;
    try { t = Number(sessionStorage.getItem('ks_reveal') || 0); sessionStorage.removeItem('ks_reveal'); } catch { /* storage blocked */ }
    const fresh = t > 0 && Date.now() - t < 10 * 60 * 1000;
    if (fresh && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setLines(0); setPhase('play'); }
  }, [session]);

  useEffect(() => {
    if (phase === 'off') return;
    const ts: number[] = [];
    if (phase === 'play') {
      ts.push(window.setTimeout(() => setLines(1), 400), window.setTimeout(() => setLines(2), 1000), window.setTimeout(() => setLines(3), 1600), window.setTimeout(() => setPhase('fly'), 2700));
    } else if (phase === 'fly') ts.push(window.setTimeout(() => setPhase('out'), 800));
    else ts.push(window.setTimeout(() => setPhase('off'), 600));
    return () => ts.forEach(clearTimeout);
  }, [phase]);

  // draw the bridge line
  useEffect(() => {
    if (phase !== 'play' || !svg.current) return;
    const W = window.innerWidth, H = window.innerHeight, span = Math.min(W * 0.8, 900), rise = span * 0.24, baseY = H * 0.8, cx = W / 2;
    let arch = '';
    for (let k = 0; k <= 60; k++) { const t = k / 60; arch += (k ? 'L' : 'M') + (cx + (t - 0.5) * span).toFixed(1) + ' ' + (baseY - Math.sin(Math.PI * t) * rise).toFixed(1); }
    let pillars = '';
    for (let k = -4; k <= 4; k++) { const x = cx + (k * span) / 8, y = baseY - Math.sin(Math.PI * (0.5 + k / 8)) * rise; pillars += `M${x.toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${baseY}`; }
    const el = svg.current;
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = `<path d="${arch}"/><path d="M${cx - span / 2} ${baseY}L${cx + span / 2} ${baseY}" opacity=".45"/><path d="${pillars}" opacity=".3" stroke-width="1"/>`;
    el.querySelectorAll('path').forEach((p, i) => {
      const L = p.getTotalLength(); p.style.strokeDasharray = String(L); p.style.strokeDashoffset = String(L);
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${1.4 + i * 0.25}s ease ${0.15 + i * 0.25}s`; p.style.strokeDashoffset = '0';
    });
  }, [phase]);

  if (phase === 'off') return null;
  const mode: FieldMode = phase === 'play' ? 'bridge' : 'fly';
  return (
    <div
      role="presentation"
      onPointerDown={() => setPhase('out')}
      className={`dark fixed inset-0 z-[100] bg-scene transition-opacity duration-500 ${phase === 'out' ? 'opacity-0' : 'opacity-100'}`}
    >
      <ParticleField mode={mode} />
      <svg ref={svg} className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 [&_path]:fill-none [&_path]:stroke-[#e8f6ff] [&_path]:stroke-[1.5] [&_path]:[stroke-linecap:round] [&_path]:[filter:drop-shadow(0_0_6px_rgba(150,210,255,.8))] ${phase === 'play' ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
      <div className={`relative flex flex-col items-center px-6 pt-[14vh] text-center transition-opacity duration-500 ${phase === 'play' ? 'opacity-100' : 'opacity-0'}`}>
        <p className={`text-3xl font-extrabold text-white transition-all duration-1000 sm:text-5xl ${lines >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>{tx('Bridge to employment.')}</p>
        <p className={`mt-2 text-3xl font-extrabold text-gray-300 transition-all duration-1000 sm:text-5xl ${lines >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>{tx('Enhance your skills.')}</p>
        <p className={`mt-4 text-base text-gray-400 transition-opacity duration-1000 ${lines >= 3 ? 'opacity-100' : 'opacity-0'}`}>{tx('Local jobs, courses and schemes for Moodbidri')}</p>
      </div>
    </div>
  );
}
