import { useEffect } from 'react';

const SITE = 'KaushalSetu';
function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el); }
  el.content = content;
}
/** Sets the browser tab title and meta description for the current page. */
export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : `${SITE}: Skills, jobs and schemes in Moodbidri`;
    setMeta('description', description);
  }, [title, description]);
}
