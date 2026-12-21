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
          updated_at = now()
      where q.client_id = p_id
        and q.deleted_at = v_client_deleted_at;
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