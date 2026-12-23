DROP POLICY IF EXISTS "VALMEX users delete offer comment attachments" ON storage.objects;
CREATE POLICY "VALMEX users delete offer comment attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'valmex-offer-comments'
  AND public.has_crm_permission('quotes.create')
  AND EXISTS (
    SELECT 1 FROM public.quotations q
    WHERE q.id::text = (storage.foldername(name))[1]
      AND q.deleted_at IS NULL
  )
);