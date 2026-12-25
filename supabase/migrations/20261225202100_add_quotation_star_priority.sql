-- VALMEX offer priority: persistent star marker and automatic cleanup.
ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS is_starred boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS quotations_starred_created_at_idx
  ON public.quotations (created_at DESC)
  WHERE is_starred = true AND deleted_at IS NULL AND status <> 'acceptata';

CREATE OR REPLACE FUNCTION public.normalize_quotation_starred()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status = 'acceptata' OR NEW.deleted_at IS NOT NULL THEN
    NEW.is_starred := false;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS normalize_quotation_starred ON public.quotations;
CREATE TRIGGER normalize_quotation_starred
BEFORE INSERT OR UPDATE OF status, deleted_at, is_starred
ON public.quotations
FOR EACH ROW
EXECUTE FUNCTION public.normalize_quotation_starred();

CREATE OR REPLACE FUNCTION public.set_quotation_star(
  p_quotation_id uuid,
  p_is_starred boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_starred boolean;
BEGIN
  IF auth.uid() IS NULL
     OR NOT public.has_crm_permission('quotes.create'::text) THEN
    RAISE EXCEPTION 'Nu ai permisiunea de a marca ofertele importante.'
      USING errcode = '42501';
  END IF;

  UPDATE public.quotations q
  SET is_starred = CASE
        WHEN p_is_starred AND q.status <> 'acceptata' AND q.deleted_at IS NULL THEN true
        ELSE false
      END
  WHERE q.id = p_quotation_id
    AND q.deleted_at IS NULL
  RETURNING q.is_starred INTO v_starred;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Oferta nu există sau a fost arhivată.';
  END IF;

  RETURN v_starred;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_quotation_star(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_quotation_star(uuid, boolean) TO authenticated;
