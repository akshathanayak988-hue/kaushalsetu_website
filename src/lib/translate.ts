import { EXTRA } from './i18nExtra';
import { JOB_TEXT } from './i18nJob';

const find = (key: string, lang: 'hi' | 'kn') => (EXTRA[key] ?? JOB_TEXT[key])?.[lang];

/** Translates an English label. Labels with numbers or a salary amount are matched by pattern; unknown text stays as it is. */
export function translate(english: string, lang: string): string {
  if (lang !== 'hi' && lang !== 'kn') return english;
  const exact = find(english, lang);
  if (exact) return exact;
  const pay = english.match(/^(₹.+) per month$/);
  if (pay) return lang === 'hi' ? `${pay[1]} ${find('per month', lang)}` : `${find('per month', lang)} ${pay[1]}`;
  const nums = english.match(/\d+/g);
  const pattern = nums && find(english.replace(/\d+/g, '{n}'), lang);
  if (!pattern) return english;
  let i = 0;
  return pattern.replace(/\{n\}/g, () => nums![i++]);
}
