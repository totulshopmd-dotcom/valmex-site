-- Preserve private task/offer comment attachments in the permanent client-purge manifest.
CREATE OR REPLACE FUNCTION public.purge_crm_client(p_client_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text;
  v_client public.clients%rowtype;
  v_project_ids uuid[] := array[]::uuid[];
  v_quote_ids uuid[] := array[]::uuid[];
  v_contract_ids uuid[] := array[]::uuid[];
  v_warranty_ids uuid[] := array[]::uuid[];
  v_conversation_ids uuid[] := array[]::uuid[];
  v_message_ids uuid[] := array[]::uuid[];
  v_lead_event_ids uuid[] := array[]::uuid[];
  v_storage_files jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  select lower(coalesce(p.role,'')) into v_role
  from public.profiles p
  where p.id = auth.uid() and p.active = true;

  if v_role not in ('admin','administrator') then
    raise exception 'Ștergerea definitivă este permisă doar administratorului.' using errcode = '42501';
  end if;

  select * into v_client
  from public.clients c
  where c.id = p_client_id and c.deleted_at is not null
  for update;

  if not found then
    raise exception 'Clientul nu există sau nu se află în Coșul de gunoi.';
  end if;

  select coalesce(array_agg(p.id), array[]::uuid[])
    into v_project_ids
  from public.projects p
  where p.client_id = p_client_id and p.deleted_at is not null;

  if exists (
    select 1 from public.projects p
    where p.client_id = p_client_id and p.deleted_at is null
  ) then
    raise exception 'Clientul are proiecte active. Acestea trebuie arhivate înainte de ștergerea definitivă.';
  end if;

  if exists (
    select 1
    from public.quotations q
    left join public.quotation_projects qp on qp.quotation_id = q.id
    where q.deleted_at is null
      and (
        q.client_id = p_client_id
        or q.project_id = any(v_project_ids)
        or qp.project_id = any(v_project_ids)
      )
  ) then
    raise exception 'Clientul are oferte active. Acestea trebuie arhivate înainte de ștergerea definitivă.';
  end if;

  select coalesce(array_agg(distinct q.id), array[]::uuid[])
    into v_quote_ids
  from public.quotations q
  left join public.quotation_projects qp on qp.quotation_id = q.id
  where q.deleted_at is not null
    and (
      q.client_id = p_client_id
      or q.project_id = any(v_project_ids)
      or qp.project_id = any(v_project_ids)
    );

  with recursive contract_tree(id) as (
    select c.id
    from public.contracts c
    where c.client_id = p_client_id
       or c.project_id = any(v_project_ids)
       or c.quotation_id = any(v_quote_ids)
    union
    select child.id
    from public.contracts child
    join contract_tree parent on child.parent_contract_id = parent.id
  )
  select coalesce(array_agg(id), array[]::uuid[])
    into v_contract_ids
  from contract_tree;

  select coalesce(array_agg(w.id), array[]::uuid[])
    into v_warranty_ids
  from public.warranties w
  where w.client_id = p_client_id
     or w.project_id = any(v_project_ids)
     or w.contract_id = any(v_contract_ids);

  select coalesce(array_agg(cc.id), array[]::uuid[])
    into v_conversation_ids
  from public.chat_conversations cc
  where cc.client_id = p_client_id
     or cc.project_id = any(v_project_ids);

  select coalesce(array_agg(cm.id), array[]::uuid[])
    into v_message_ids
  from public.chat_messages cm
  where cm.conversation_id = any(v_conversation_ids);

  select coalesce(array_agg(le.id), array[]::uuid[])
    into v_lead_event_ids
  from public.lead_events le
  where le.conversation_id = any(v_conversation_ids);

  select coalesce(
    jsonb_agg(distinct jsonb_build_object('bucket', f.bucket, 'path', f.path)),
    '[]'::jsonb
  )
  into v_storage_files
  from (
    select 'valmex-clienti'::text as bucket, d.storage_path as path
    from public.documents d
    where d.storage_path is not null and d.storage_path <> ''
      and (
        d.client_id = p_client_id
        or d.project_id = any(v_project_ids)
        or d.metadata->>'quotation_id' = any(
          select u.qid::text from unnest(v_quote_ids) as u(qid)
        )
      )
      and coalesce(d.category,'') <> 'calcul_intern'
    union all
    select 'valmex-internal', d.storage_path
    from public.documents d
    where d.storage_path is not null and d.storage_path <> ''
      and (
        d.client_id = p_client_id
        or d.project_id = any(v_project_ids)
        or d.metadata->>'quotation_id' = any(
          select u.qid::text from unnest(v_quote_ids) as u(qid)
        )
      )
      and d.category = 'calcul_intern'
    union all
    select 'valmex-clienti', ph.storage_path
    from public.project_photos ph
    where ph.storage_path is not null and ph.storage_path <> ''
      and (ph.client_id = p_client_id or ph.project_id = any(v_project_ids))
    union all
    select 'valmex-clienti', w.document_path
    from public.warranties w
    where w.document_path is not null and w.document_path <> ''
      and w.id = any(v_warranty_ids)
    union all
    select 'valmex-clienti', cd.storage_path
    from public.contract_documents cd
    where cd.storage_path is not null and cd.storage_path <> ''
      and cd.contract_id = any(v_contract_ids)
    union all
    select 'valmex-chat', ca.storage_path
    from public.chat_attachments ca
    where ca.storage_path is not null and ca.storage_path <> ''
      and (
        ca.conversation_id = any(v_conversation_ids)
        or ca.message_id = any(v_message_ids)
      )
    union all
    select 'valmex-offer-comments'::text as bucket, qc.attachment->>'path' as path
    from public.quotation_comments qc
    join public.quotations q on q.id=qc.quotation_id
    left join public.quotation_projects qp on qp.quotation_id=q.id
    where qc.attachment->>'path' is not null
      and (q.client_id=p_client_id or q.project_id=any(v_project_ids) or qp.project_id=any(v_project_ids))
    union all
    select 'valmex-task-comments'::text as bucket, item.value->>'path' as path
    from public.task_comments tc
    join public.tasks t on t.id=tc.task_id
    cross join lateral jsonb_array_elements(coalesce(tc.attachments,'[]'::jsonb)) as item(value)
    where item.value->>'path' is not null
      and (t.client_id=p_client_id or t.project_id=any(v_project_ids))
  ) f;

  delete from public.crm_notifications n
  where n.payload ->> 'client_id' = p_client_id::text
     or n.payload ->> 'project_id' in (select unnest(v_project_ids)::text)
     or n.payload ->> 'task_id' in (select t.id::text from public.tasks t where t.client_id = p_client_id or t.project_id = any(v_project_ids))
     or n.payload ->> 'quotation_id' in (select unnest(v_quote_ids)::text)
     or n.payload ->> 'offer_id' in (select unnest(v_quote_ids)::text)
     or n.payload ->> 'reminder_id' in (select r0.id::text from public.crm_reminders r0 where r0.client_id = p_client_id or r0.project_id = any(v_project_ids) or r0.quotation_id = any(v_quote_ids))
     or n.payload ->> 'conversation_id' in (select unnest(v_conversation_ids)::text)
     or (n.payload ->> 'entity_type' = 'client' and n.payload ->> 'entity_id' = p_client_id::text)
     or (n.payload ->> 'entity_type' = 'project' and n.payload ->> 'entity_id' in (select unnest(v_project_ids)::text))
     or (n.payload ->> 'entity_type' = 'task' and n.payload ->> 'entity_id' in (select t.id::text from public.tasks t where t.client_id = p_client_id or t.project_id = any(v_project_ids)))
     or (n.payload ->> 'entity_type' in ('offer','quotation') and n.payload ->> 'entity_id' in (select unnest(v_quote_ids)::text))
     or (n.payload ->> 'entity_type' = 'chat' and n.payload ->> 'entity_id' in (select unnest(v_conversation_ids)::text));

  delete from public.crm_reminders r
  where r.client_id = p_client_id
     or r.project_id = any(v_project_ids)
     or r.quotation_id = any(v_quote_ids)
     or r.lead_event_id = any(v_lead_event_ids);

  delete from public.chat_offer_intakes
  where conversation_id = any(v_conversation_ids);

  delete from public.chat_attachments
  where conversation_id = any(v_conversation_ids)
     or message_id = any(v_message_ids);

  delete from public.chat_action_items
  where conversation_id = any(v_conversation_ids)
     or report_id in (
       select cr.id from public.chat_ai_reports cr
       where cr.client_id = p_client_id
          or cr.project_id = any(v_project_ids)
          or cr.conversation_id = any(v_conversation_ids)
     );

  delete from public.chat_ai_reports cr
  where cr.client_id = p_client_id
     or cr.project_id = any(v_project_ids)
     or cr.conversation_id = any(v_conversation_ids);

  delete from public.lead_events
  where id = any(v_lead_event_ids);

  delete from public.chat_conversations
  where id = any(v_conversation_ids);

  delete from public.work_session_pauses wsp
  where wsp.work_session_id in (
    select ws.id from public.work_sessions ws
    where ws.project_id = any(v_project_ids)
  );

  delete from public.work_session_corrections wsc
  where wsc.work_session_id in (
    select ws.id from public.work_sessions ws
    where ws.project_id = any(v_project_ids)
  );

  delete from public.work_session_totals wst
  where wst.project_id = any(v_project_ids);

  delete from public.work_sessions
  where project_id = any(v_project_ids);

  delete from public.payments
  where project_id = any(v_project_ids)
     or contract_id = any(v_contract_ids);

  delete from public.contract_documents
  where contract_id = any(v_contract_ids);

  delete from public.interventions
  where client_id = p_client_id
     or project_id = any(v_project_ids)
     or warranty_id = any(v_warranty_ids);

  delete from public.warranty_audit
  where warranty_id = any(v_warranty_ids);

  perform set_config('app.valmex_warranty_delete', 'on', true);

  delete from public.warranties
  where id = any(v_warranty_ids);

  update public.contracts
  set parent_contract_id = null
  where id = any(v_contract_ids);

  delete from public.contracts
  where id = any(v_contract_ids);

  delete from public.measurements
  where client_id = p_client_id
     or project_id = any(v_project_ids);

  delete from public.project_materials
  where project_id = any(v_project_ids);

  delete from public.project_photos
  where client_id = p_client_id
     or project_id = any(v_project_ids);

  delete from public.activities
  where client_id = p_client_id
     or project_id = any(v_project_ids);

  delete from public.tasks
  where client_id = p_client_id
     or project_id = any(v_project_ids);

  delete from public.documents d
  where d.client_id = p_client_id
     or d.project_id = any(v_project_ids)
     or d.metadata->>'quotation_id' = any(
       select u.qid::text from unnest(v_quote_ids) as u(qid)
     );

  delete from public.quotation_items
  where quotation_id = any(v_quote_ids);

  delete from public.quotation_projects
  where quotation_id = any(v_quote_ids)
     or project_id = any(v_project_ids);

  delete from public.quotations
  where id = any(v_quote_ids);

  delete from public.projects
  where id = any(v_project_ids);

  delete from public.clients
  where id = p_client_id and deleted_at is not null;

  return jsonb_build_object(
    'success', true,
    'client_id', p_client_id,
    'client_name', trim(coalesce(v_client.first_name,'') || ' ' || coalesce(v_client.last_name,'')),
    'deleted_projects', coalesce(array_length(v_project_ids,1),0),
    'deleted_offers', coalesce(array_length(v_quote_ids,1),0),
    'storage_files', v_storage_files
  );
end;
$function$


-- A client purge removes comment rows before the browser removes the returned Storage objects.
-- Allow administrators to finish that cleanup after the parent rows have been purged.
drop policy if exists "VALMEX users delete offer comment attachments" on storage.objects;
create policy "VALMEX users delete offer comment attachments"
on storage.objects for delete to authenticated
using (
 bucket_id='valmex-offer-comments'
 and (
  public.current_user_role()='administrator'
  or (
   public.has_crm_permission('quotes.create')
   and exists (
    select 1 from public.quotations q
    where q.id::text=(storage.foldername(name))[1]
      and q.deleted_at is null
   )
  )
 )
);

drop policy if exists "Comment authors delete task attachments" on storage.objects;
create policy "Comment authors delete task attachments"
on storage.objects for delete to authenticated
using (
 bucket_id='valmex-task-comments'
 and (
  public.current_user_role()='administrator'
  or exists (
   select 1
   from public.task_comments c
   join public.tasks t on t.id=c.task_id
   where t.id::text=(storage.foldername(objects.name))[1]
     and c.id::text=(storage.foldername(objects.name))[2]
     and (
      c.created_by=auth.uid()
      or public.has_crm_permission('tasks.manage'::text)
      or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
     )
  )
 )
);

do $$ begin
 if not exists (
  select 1 from pg_publication_tables
  where pubname='supabase_realtime'
    and schemaname='public'
    and tablename='quotation_comments'
 ) then
  alter publication supabase_realtime add table public.quotation_comments;
 end if;
end $$;
