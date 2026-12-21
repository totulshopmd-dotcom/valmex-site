ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_is_current boolean;

CREATE INDEX IF NOT EXISTS idx_quotations_deleted_at
  ON public.quotations (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_quotations_active_client
  ON public.quotations (client_id, quotation_code) WHERE deleted_at IS NULL;

DROP POLICY IF EXISTS "Users with quotation permission view quotations" ON public.quotations;
CREATE POLICY "Users with quotation permission view active quotations"
  ON public.quotations FOR SELECT TO authenticated
  USING (public.has_crm_permission('quotes.create') AND deleted_at IS NULL);
DROP POLICY IF EXISTS "Trash viewers can view archived quotations" ON public.quotations;
CREATE POLICY "Trash viewers can view archived quotations"
  ON public.quotations FOR SELECT TO authenticated
  USING (public.has_crm_permission('trash.view') AND deleted_at IS NOT NULL);

DROP POLICY IF EXISTS "Users with quotation permission view quotation items" ON public.quotation_items;
CREATE POLICY "Users with quotation permission view active quotation items"
  ON public.quotation_items FOR SELECT TO authenticated
  USING (
    public.has_crm_permission('quotes.create')
    AND EXISTS (
      SELECT 1 FROM public.quotations q
      WHERE q.id = quotation_items.quotation_id AND q.deleted_at IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.archive_crm_offer(p_quotation_id uuid, p_archive_client boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_quote public.quotations%rowtype;
  v_deleted_at timestamptz := now();
  v_other_offers integer := 0;
  v_archived_versions integer := 0;
  v_archived_projects integer := 0;
  v_client_archived boolean := false;
  v_items integer := 0;
  v_documents integer := 0;
  v_contracts integer := 0;
  v_reminders integer := 0;
BEGIN
  IF auth.uid() IS NULL OR public.current_user_role() IS DISTINCT FROM 'administrator' THEN
    RAISE EXCEPTION 'Doar administratorul poate arhiva oferte.' USING errcode = '42501';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotations
  WHERE id = p_quotation_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Oferta nu există sau este deja arhivată.';
  END IF;

  SELECT count(DISTINCT quotation_code) INTO v_other_offers
  FROM public.quotations
  WHERE client_id = v_quote.client_id
    AND deleted_at IS NULL
    AND quotation_code <> v_quote.quotation_code;

  IF p_archive_client AND v_other_offers > 0 THEN
    RAISE EXCEPTION 'Clientul are și alte oferte active. Arhivează mai întâi separat celelalte oferte.';
  END IF;

  SELECT count(*) INTO v_items
  FROM public.quotation_items qi
  JOIN public.quotations q ON q.id = qi.quotation_id
  WHERE q.client_id = v_quote.client_id
    AND q.quotation_code = v_quote.quotation_code;

  SELECT count(*) INTO v_documents
  FROM public.documents d
  WHERE d.client_id = v_quote.client_id
    AND (
      d.metadata->>'quotation_id' IN (
        SELECT q.id::text FROM public.quotations q
        WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
      )
      OR d.metadata->>'quotation_code' = v_quote.quotation_code
      OR d.file_name LIKE v_quote.quotation_code || '-%'
    );

  SELECT count(*) INTO v_contracts
  FROM public.contracts c
  WHERE c.quotation_id IN (
    SELECT q.id FROM public.quotations q
    WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
  );

  SELECT count(*) INTO v_reminders
  FROM public.crm_reminders r
  WHERE r.quotation_id IN (
    SELECT q.id FROM public.quotations q
    WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
  );

  UPDATE public.quotations
  SET archived_is_current = is_current,
      is_current = false,
      deleted_at = v_deleted_at,
      deleted_by = auth.uid(),
      updated_at = now()
  WHERE client_id = v_quote.client_id
    AND quotation_code = v_quote.quotation_code
    AND deleted_at IS NULL;
  GET DIAGNOSTICS v_archived_versions = ROW_COUNT;

  UPDATE public.crm_notifications
  SET read_at = COALESCE(read_at, now())
  WHERE event_type = 'offer'
    AND read_at IS NULL
    AND (
      payload->>'quotation_id' IN (
        SELECT q.id::text FROM public.quotations q
        WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
      )
      OR payload->>'entity_id' IN (
        SELECT q.id::text FROM public.quotations q
        WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
      )
    );

  IF p_archive_client THEN
    PERFORM public.archive_crm_record('client', v_quote.client_id);
    v_client_archived := true;
    SELECT count(*) INTO v_archived_projects
    FROM public.projects
    WHERE client_id = v_quote.client_id AND deleted_at = v_deleted_at;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'quotation_id', p_quotation_id,
    'quotation_code', v_quote.quotation_code,
    'archived_versions', v_archived_versions,
    'other_active_offers', v_other_offers,
    'client_archived', v_client_archived,
    'archived_projects', v_archived_projects,
    'preserved_records', jsonb_build_object(
      'quotation_items', v_items,
      'documents', v_documents,
      'contracts', v_contracts,
      'reminders', v_reminders
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.restore_crm_offer(p_quotation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_quote public.quotations%rowtype;
  v_role text;
  v_can_restore boolean := false;
  v_restored_versions integer := 0;
  v_items integer := 0;
  v_documents integer := 0;
  v_contracts integer := 0;
  v_reminders integer := 0;
  v_links integer := 0;
  v_current_restored boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autentificare necesară.' USING errcode = '42501';
  END IF;

  SELECT lower(coalesce(p.role,'')) INTO v_role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.active = true;

  IF v_role IN ('admin','administrator') THEN
    v_can_restore := true;
  ELSE
    SELECT EXISTS(
      SELECT 1 FROM public.employee_permissions ep
      WHERE ep.employee_id = auth.uid()
        AND ep.permission_key = 'trash.restore'
        AND ep.granted = true
    ) INTO v_can_restore;
  END IF;

  IF NOT v_can_restore THEN
    RAISE EXCEPTION 'Nu ai permisiunea de a restaura oferte.' USING errcode = '42501';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotations
  WHERE id = p_quotation_id AND deleted_at IS NOT NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Oferta nu există sau nu este arhivată.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = v_quote.client_id AND c.deleted_at IS NOT NULL
  ) OR EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = v_quote.project_id AND p.deleted_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Clientul sau proiectul ofertei este arhivat. Restaurează mai întâi clientul și proiectul din Coș.';
  END IF;

  UPDATE public.quotations
  SET deleted_at = NULL,
      deleted_by = NULL,
      is_current = CASE
        WHEN archived_is_current IS TRUE
          AND NOT EXISTS (
            SELECT 1 FROM public.quotations active_q
            WHERE active_q.quotation_code = v_quote.quotation_code
              AND active_q.client_id = v_quote.client_id
              AND active_q.deleted_at IS NULL
              AND active_q.is_current = true
          )
        THEN true ELSE false END,
      archived_is_current = NULL,
      updated_at = now()
  WHERE client_id = v_quote.client_id
    AND quotation_code = v_quote.quotation_code
    AND deleted_at = v_quote.deleted_at;
  GET DIAGNOSTICS v_restored_versions = ROW_COUNT;

  SELECT EXISTS (
    SELECT 1 FROM public.quotations q
    WHERE q.client_id = v_quote.client_id
      AND q.quotation_code = v_quote.quotation_code
      AND q.deleted_at IS NULL AND q.is_current = true
  ) INTO v_current_restored;

  SELECT count(*) INTO v_items
  FROM public.quotation_items qi
  JOIN public.quotations q ON q.id = qi.quotation_id
  WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code;

  SELECT count(*) INTO v_documents
  FROM public.documents d
  WHERE d.client_id = v_quote.client_id
    AND (
      d.metadata->>'quotation_code' = v_quote.quotation_code
      OR d.file_name LIKE v_quote.quotation_code || '-%'
    );

  SELECT count(*) INTO v_contracts
  FROM public.contracts c
  WHERE c.quotation_id IN (
    SELECT q.id FROM public.quotations q
    WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
  );

  SELECT count(*) INTO v_reminders
  FROM public.crm_reminders r
  WHERE r.quotation_id IN (
    SELECT q.id FROM public.quotations q
    WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
  );

  SELECT count(*) INTO v_links
  FROM public.quotation_projects qp
  WHERE qp.quotation_id IN (
    SELECT q.id FROM public.quotations q
    WHERE q.client_id = v_quote.client_id AND q.quotation_code = v_quote.quotation_code
  );

  RETURN jsonb_build_object(
    'success', true,
    'type', 'offer',
    'quotation_id', p_quotation_id,
    'quotation_code', v_quote.quotation_code,
    'restored_versions', v_restored_versions,
    'current_version_restored', v_current_restored,
    'preserved_records', jsonb_build_object(
      'quotation_items', v_items,
      'documents', v_documents,
      'contracts', v_contracts,
      'reminders', v_reminders,
      'quotation_links', v_links
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.archive_crm_offer(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_crm_offer(uuid,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.restore_crm_offer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_crm_offer(uuid) TO authenticated;
