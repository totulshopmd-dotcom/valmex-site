CREATE TABLE IF NOT EXISTS public.quotation_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quotation_comments_quote_created
  ON public.quotation_comments (quotation_id, created_at ASC);

ALTER TABLE public.quotation_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users with quotation permission view offer comments" ON public.quotation_comments;
CREATE POLICY "Users with quotation permission view offer comments"
  ON public.quotation_comments FOR SELECT TO authenticated
  USING (
    public.has_crm_permission('quotes.create')
    AND EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_comments.quotation_id
        AND q.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "Users with quotation permission add offer comments" ON public.quotation_comments;
CREATE POLICY "Users with quotation permission add offer comments"
  ON public.quotation_comments FOR INSERT TO authenticated
  WITH CHECK (
    public.has_crm_permission('quotes.create')
    AND created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_comments.quotation_id
        AND q.deleted_at IS NULL
    )
  );

GRANT SELECT, INSERT ON public.quotation_comments TO authenticated;
