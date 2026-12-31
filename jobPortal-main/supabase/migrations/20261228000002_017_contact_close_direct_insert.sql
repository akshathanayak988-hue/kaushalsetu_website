-- Run only AFTER the new website is live: it stops anyone bypassing the Edge Function's checks.
DROP POLICY IF EXISTS "contact_insert" ON public.contact_messages;
REVOKE INSERT ON public.contact_messages FROM anon, authenticated;
