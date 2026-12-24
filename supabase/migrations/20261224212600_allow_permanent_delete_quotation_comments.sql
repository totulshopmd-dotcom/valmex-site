DROP POLICY IF EXISTS "VALMEX users delete quotation comments" ON public.quotation_comments;
CREATE POLICY "VALMEX users delete quotation comments"
ON public.quotation_comments FOR DELETE TO authenticated
USING (
  public.has_crm_permission('quotes.create')
  AND EXISTS (
    SELECT 1 FROM public.quotations q
    WHERE q.id = quotation_comments.quotation_id
      AND q.deleted_at IS NULL
  )
);