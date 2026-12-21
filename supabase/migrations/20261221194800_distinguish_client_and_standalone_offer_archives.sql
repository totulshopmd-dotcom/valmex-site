ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS archived_with_client boolean NOT NULL DEFAULT false;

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
      archived_with_client = p_archive_client,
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
      archived_with_client = false,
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
CREATE OR REPLACE FUNCTION public.restore_crm_record(p_type text, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_count integer := 0;
  v_client_deleted_at timestamptz;
  v_projects integer := 0;
  v_role text;
  v_can_restore boolean := false;
  v_measurements integer := 0;
  v_documents integer := 0;
  v_contracts integer := 0;
  v_payments integer := 0;
  v_warranties integer := 0;
  v_photos integer := 0;
  v_materials integer := 0;
  v_quotations integer := 0;
  v_restored_offers integer := 0;
  v_tasks integer := 0;
  v_interventions integer := 0;
  v_reminders integer := 0;
  v_activities integer := 0;
  v_chat_conversations integer := 0;
  v_chat_ai_reports integer := 0;
  v_financial_summaries integer := 0;
  v_quotation_links integer := 0;
  v_work_sessions integer := 0;
  v_work_session_totals integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  select lower(coalesce(p.role,'')) into v_role
  from public.profiles p
  where p.id = auth.uid() and p.active = true;

  if v_role in ('admin','administrator') then
    v_can_restore := true;
  else
    select exists(
      select 1 from public.employee_permissions ep
      where ep.employee_id = auth.uid()
        and ep.permission_key = 'trash.restore'
        and ep.granted = true
    ) into v_can_restore;
  end if;

  if not v_can_restore then
    raise exception 'Nu ai permisiunea de a restaura înregistrări.' using errcode = '42501';
  end if;

  if p_type = 'client' then
    select c.deleted_at into v_client_deleted_at
    from public.clients c
    where c.id = p_id and c.deleted_at is not null
    for update;

    if v_client_deleted_at is null then
      raise exception 'Clientul nu există sau nu este arhivat.';
    end if;

    update public.clients
      set deleted_at = null, deleted_by = null
      where id = p_id and deleted_at = v_client_deleted_at;

    update public.projects
      set deleted_at = null, deleted_by = null
      where client_id = p_id and deleted_at = v_client_deleted_at;
    get diagnostics v_projects = row_count;

    -- Offers archived as part of the same client archive are restored with the client.
    -- Standalone archived offers remain independently recoverable in the offers tab.
    update public.quotations q
      set deleted_at = null,
          deleted_by = null,
          is_current = case
            when q.archived_is_current is true
              and not exists (
                select 1 from public.quotations active_q
                where active_q.client_id = q.client_id
                  and active_q.quotation_code = q.quotation_code
                  and active_q.deleted_at is null
                  and active_q.is_current = true
              )
            then true else false end,
          archived_is_current = null,
          archived_with_client = false,
          updated_at = now()
      where q.client_id = p_id
        and q.deleted_at = v_client_deleted_at
        and q.archived_with_client IS TRUE;
    get diagnostics v_restored_offers = row_count;

    select count(*) into v_measurements from public.measurements m
      where m.client_id = p_id or m.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_documents from public.documents d
      where d.client_id = p_id or d.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_contracts from public.contracts c
      where c.client_id = p_id or c.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_payments from public.payments pay
      where pay.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_warranties from public.warranties w
      where w.client_id = p_id or w.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_photos from public.project_photos ph
      where ph.client_id = p_id or ph.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_materials from public.project_materials pm
      where pm.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_quotations from public.quotations q
      where q.client_id = p_id or q.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_tasks from public.tasks t
      where t.client_id = p_id or t.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_interventions from public.interventions i
      where i.client_id = p_id or i.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_reminders from public.crm_reminders r
      where r.client_id = p_id or r.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_activities from public.activities a
      where a.client_id = p_id or a.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_chat_conversations from public.chat_conversations cc
      where cc.client_id = p_id or cc.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_chat_ai_reports from public.chat_ai_reports cr
      where cr.client_id = p_id or cr.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_financial_summaries from public.contract_financial_summary fs
      where fs.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_quotation_links from public.quotation_projects qp
      where qp.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_work_sessions from public.work_sessions ws
      where ws.project_id in (select p.id from public.projects p where p.client_id = p_id);
    select count(*) into v_work_session_totals from public.work_session_totals wst
      where wst.project_id in (select p.id from public.projects p where p.client_id = p_id);

    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'restored_projects', v_projects,
      'restored_offers', v_restored_offers,
      'preserved_records', jsonb_build_object(
        'measurements',v_measurements,'documents',v_documents,'contracts',v_contracts,
        'payments',v_payments,'warranties',v_warranties,'photos',v_photos,
        'materials',v_materials,'quotations',v_quotations,'tasks',v_tasks,
        'interventions',v_interventions,'reminders',v_reminders,'activities',v_activities,
        'chat_conversations',v_chat_conversations,'chat_ai_reports',v_chat_ai_reports,
        'financial_summaries',v_financial_summaries,'quotation_links',v_quotation_links,
        'work_sessions',v_work_sessions,'work_session_totals',v_work_session_totals
      )
    );

  elsif p_type = 'project' then
    update public.projects
      set deleted_at = null, deleted_by = null
      where id = p_id and deleted_at is not null;
    get diagnostics v_count = row_count;

    if v_count = 0 then
      raise exception 'Înregistrarea nu există sau nu este arhivată.';
    end if;

    select count(*) into v_measurements from public.measurements where project_id = p_id;
    select count(*) into v_documents from public.documents where project_id = p_id;
    select count(*) into v_contracts from public.contracts where project_id = p_id;
    select count(*) into v_payments from public.payments where project_id = p_id;
    select count(*) into v_warranties from public.warranties where project_id = p_id;
    select count(*) into v_photos from public.project_photos where project_id = p_id;
    select count(*) into v_materials from public.project_materials where project_id = p_id;
    select count(*) into v_quotations from public.quotations where project_id = p_id;
    select count(*) into v_tasks from public.tasks where project_id = p_id;
    select count(*) into v_interventions from public.interventions where project_id = p_id;
    select count(*) into v_reminders from public.crm_reminders where project_id = p_id;
    select count(*) into v_activities from public.activities where project_id = p_id;
    select count(*) into v_chat_conversations from public.chat_conversations where project_id = p_id;
    select count(*) into v_chat_ai_reports from public.chat_ai_reports where project_id = p_id;
    select count(*) into v_financial_summaries from public.contract_financial_summary where project_id = p_id;
    select count(*) into v_quotation_links from public.quotation_projects where project_id = p_id;
    select count(*) into v_work_sessions from public.work_sessions where project_id = p_id;
    select count(*) into v_work_session_totals from public.work_session_totals where project_id = p_id;

    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'preserved_records', jsonb_build_object(
        'measurements',v_measurements,'documents',v_documents,'contracts',v_contracts,
        'payments',v_payments,'warranties',v_warranties,'photos',v_photos,
        'materials',v_materials,'quotations',v_quotations,'tasks',v_tasks,
        'interventions',v_interventions,'reminders',v_reminders,'activities',v_activities,
        'chat_conversations',v_chat_conversations,'chat_ai_reports',v_chat_ai_reports,
        'financial_summaries',v_financial_summaries,'quotation_links',v_quotation_links,
        'work_sessions',v_work_sessions,'work_session_totals',v_work_session_totals
      )
    );
  else
    raise exception 'Tip de înregistrare invalid.';
  end if;
end;
$function$;
