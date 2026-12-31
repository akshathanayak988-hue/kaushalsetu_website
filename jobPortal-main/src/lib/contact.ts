/** Real contact details come from .env. Nothing is shown unless you set it (no made-up numbers or addresses). */
export const CONTACT_EMAIL: string = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || '';
export const CONTACT_PHONE: string = (import.meta.env.VITE_CONTACT_PHONE as string | undefined)?.trim() || '';
export const phoneHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;
