ALTER TABLE public.quotation_comments
  ADD COLUMN IF NOT EXISTS attachment jsonb;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('valmex-offer-comments', 'valmex-offer-comments', false, 10485760,
        ARRAY['image/jpeg','image/png','application/pdf'])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "VALMEX users read offer comment attachments" ON storage.objects;
CREATE POLICY "VALMEX users read offer comment attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'valmex-offer-comments'
  AND public.has_crm_permission('quotes.create')
  AND EXISTS (
    SELECT 1 FROM public.quotation_comments c
    JOIN public.quotations q ON q.id = c.quotation_id
    WHERE c.id::text = (storage.foldername(name))[2]
      AND q.id::text = (storage.foldername(name))[1]
      AND q.deleted_at IS NULL
  )
);

DROP POLICY IF EXISTS "VALMEX users upload offer comment attachments" ON storage.objects;
CREATE POLICY "VALMEX users upload offer comment attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'valmex-offer-comments'
  AND public.has_crm_permission('quotes.create')
  AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
  AND EXISTS (
    SELECT 1 FROM public.quotations q
    WHERE q.id::text = (storage.foldername(name))[1]
      AND q.deleted_at IS NULL
  )
);