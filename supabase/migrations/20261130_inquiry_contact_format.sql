-- Apply after reviewing existing policies; does not change historical records.
-- Restrictive policy supplements existing insert authorization.
DROP POLICY IF EXISTS "Website inquiry contact format" ON public.inquiries;
CREATE POLICY "Website inquiry contact format" ON public.inquiries AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (source IS DISTINCT FROM 'website' OR (
 phone ~ '^\+[1-9][0-9]{6,14}$'
 AND (email IS NULL OR trim(email) = '' OR (length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
));
