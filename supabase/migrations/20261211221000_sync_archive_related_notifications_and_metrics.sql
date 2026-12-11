-- VALMEX CRM: keep archived client/project records out of active feeds and reminders.
-- Preserve all linked business records; only remove notifications that point to archived records.

create or replace function public.purge_crm_notifications_for_archived_record(p_type text, p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_deleted integer := 0;
begin
  if p_type not in ('client','project') or p_id is null then
    raise exception 'Tip sau identificator invalid pentru curățarea notificărilor.';
  end if;

  with linked_projects as (
    select p.id
    from public.projects p
    where (p_type = 'project' and p.id = p_id)
       or (p_type = 'client' and p.client_id = p_id)
  ),
  linked_tasks as (
    select t.id
    from public.tasks t
    where (p_type = 'client' and t.client_id = p_id)
       or t.project_id in (select id from linked_projects)
  ),
  linked_quotations as (
    select q.id
    from public.quotations q
    where (p_type = 'client' and q.client_id = p_id)
       or q.project_id in (select id from linked_projects)
       or q.id in (
         select qp.quotation_id
         from public.quotation_projects qp
         where qp.project_id in (select id from linked_projects)
       )
  ),
  linked_reminders as (
    select r.id
    from public.crm_reminders r
    where (p_type = 'client' and r.client_id = p_id)
       or r.project_id in (select id from linked_projects)
       or (r.entity_type = 'client' and p_type = 'client' and r.entity_id = p_id::text)
       or (r.entity_type = 'project' and r.entity_id in (select id::text from linked_projects))
       or r.quotation_id in (select id from linked_quotations)
  ),
  linked_conversations as (
    select cc.id
    from public.chat_conversations cc
    where (p_type = 'client' and cc.client_id = p_id)
       or cc.project_id in (select id from linked_projects)
  )
  delete from public.crm_notifications n
  where
       (p_type = 'client' and n.payload ->> 'client_id' = p_id::text)
    or n.payload ->> 'project_id' in (select id::text from linked_projects)
    or n.payload ->> 'task_id' in (select id::text from linked_tasks)
    or n.payload ->> 'quotation_id' in (select id::text from linked_quotations)
    or n.payload ->> 'offer_id' in (select id::text from linked_quotations)
    or n.payload ->> 'reminder_id' in (select id::text from linked_reminders)
    or n.payload ->> 'conversation_id' in (select id::text from linked_conversations)
    or (p_type = 'client' and n.payload ->> 'entity_type' = 'client' and n.payload ->> 'entity_id' = p_id::text)
    or (n.payload ->> 'entity_type' = 'project' and n.payload ->> 'entity_id' in (select id::text from linked_projects))
    or (n.payload ->> 'entity_type' in ('offer','quotation') and n.payload ->> 'entity_id' in (select id::text from linked_quotations))
    or (n.payload ->> 'entity_type' = 'task' and n.payload ->> 'entity_id' in (select id::text from linked_tasks))
    or (n.payload ->> 'entity_type' in ('reminder','followup') and n.payload ->> 'entity_id' in (select id::text from linked_reminders))
    or (n.payload ->> 'entity_type' = 'chat' and n.payload ->> 'entity_id' in (select id::text from linked_conversations));

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.purge_crm_notifications_for_archived_record(text, uuid) from public, anon, authenticated;

create or replace function public.archive_crm_record(p_type text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count integer := 0;
  v_deleted_at timestamptz := now();
  v_projects integer := 0;
  v_notifications integer := 0;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'administrator' then
    raise exception 'Doar administratorul poate arhiva înregistrări.' using errcode = '42501';
  end if;

  if p_type = 'client' then
    update public.clients
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where id = p_id and deleted_at is null;
    get diagnostics v_count = row_count;
    if v_count = 0 then
      raise exception 'Clientul nu există sau este deja arhivat.';
    end if;

    update public.projects
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where client_id = p_id and deleted_at is null;
    get diagnostics v_projects = row_count;

    v_notifications := public.purge_crm_notifications_for_archived_record('client', p_id);
    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'archived_projects', v_projects,
      'removed_notifications', v_notifications
    );

  elsif p_type = 'project' then
    update public.projects
      set deleted_at = v_deleted_at, deleted_by = auth.uid()
      where id = p_id and deleted_at is null;
    get diagnostics v_count = row_count;
    if v_count = 0 then
      raise exception 'Înregistrarea nu există sau este deja arhivată.';
    end if;

    v_notifications := public.purge_crm_notifications_for_archived_record('project', p_id);
    return jsonb_build_object(
      'success', true, 'type', p_type, 'id', p_id,
      'removed_notifications', v_notifications
    );
  else
    raise exception 'Tip de înregistrare invalid.';
  end if;
end;
$function$;

-- A project cannot be restored while its parent client remains archived.
create or replace function public.guard_project_restore_client_active()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_client_deleted_at timestamptz;
begin
  if old.deleted_at is not null and new.deleted_at is null then
    select c.deleted_at
      into v_client_deleted_at
      from public.clients c
      where c.id = new.client_id;

    if not found or v_client_deleted_at is not null then
      raise exception 'Restaurează mai întâi clientul asociat proiectului.';
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function public.guard_project_restore_client_active() from public, anon, authenticated;
drop trigger if exists guard_project_restore_client_active on public.projects;
create trigger guard_project_restore_client_active
before update of deleted_at on public.projects
for each row execute function public.guard_project_restore_client_active();

-- Do not enqueue due reminders while their client/project/quotation is archived.
create or replace function public.valmex_claim_due_reminders(p_limit integer default 50)
returns setof public.crm_reminders
language sql
security definer
set search_path = 'public'
as $function$
  with picked as (
    select r.id
    from public.crm_reminders r
    where r.status = 'pending'
      and r.notification_sent = false
      and r.notified_at is null
      and r.due_at <= now()
      and (r.claimed_at is null or r.claimed_at < now() - interval '5 minutes')
      and (
        r.project_id is null
        or exists (
          select 1
          from public.projects p
          join public.clients c on c.id = p.client_id
          where p.id = r.project_id
            and p.deleted_at is null
            and c.deleted_at is null
        )
      )
      and (
        r.client_id is null
        or exists (
          select 1
          from public.clients c
          where c.id = r.client_id and c.deleted_at is null
        )
      )
      and (
        r.quotation_id is null
        or exists (
          select 1
          from public.quotations q
          where q.id = r.quotation_id
            and (q.client_id is null or exists (
              select 1 from public.clients c
              where c.id = q.client_id and c.deleted_at is null
            ))
            and (
              (q.project_id is null and not exists (
                select 1 from public.quotation_projects qp where qp.quotation_id = q.id
              ))
              or (q.project_id is not null and exists (
                select 1
                from public.projects p join public.clients c on c.id = p.client_id
                where p.id = q.project_id and p.deleted_at is null and c.deleted_at is null
              ))
              or exists (
                select 1
                from public.quotation_projects qp
                join public.projects p on p.id = qp.project_id
                join public.clients c on c.id = p.client_id
                where qp.quotation_id = q.id
                  and p.deleted_at is null and c.deleted_at is null
              )
            )
        )
      )
    order by r.due_at asc
    limit greatest(1, least(p_limit, 100))
    for update skip locked
  )
  update public.crm_reminders r
    set claimed_at = now(), updated_at = now()
    from picked p
    where r.id = p.id
    returning r.*;
$function$;

-- Stop feed notifications for chat conversations attached to archived records.
create or replace function public.crm_notify_new_visitor_chat_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_assigned uuid;
  v_name text;
  v_client uuid;
  v_project uuid;
  v_project_client uuid;
  v_recipients uuid[];
begin
  if new.sender_type <> 'visitor' or new.visibility <> 'public' then return new; end if;

  select cc.assigned_to, cc.visitor_name, cc.client_id, cc.project_id
    into v_assigned, v_name, v_client, v_project
    from public.chat_conversations cc
    where cc.id = new.conversation_id;

  if not found then return new; end if;

  if v_client is not null and exists (
    select 1 from public.clients c where c.id = v_client and c.deleted_at is not null
  ) then return new; end if;

  if v_project is not null then
    select p.client_id into v_project_client
    from public.projects p
    where p.id = v_project and p.deleted_at is null;
    if not found then return new; end if;
    if exists (
      select 1 from public.clients c
      where c.id = v_project_client and c.deleted_at is not null
    ) then return new; end if;
  end if;

  if v_assigned is not null then
    v_recipients := array[v_assigned];
  else
    select array_agg(id) into v_recipients
    from public.profiles
    where active = true and role = 'administrator';
  end if;

  if coalesce(array_length(v_recipients, 1), 0) = 0 then return new; end if;

  insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
  select p.id, 'message-' || new.id::text, 'chat', 'Mesaj nou în chat VALMEX',
    coalesce(nullif(v_name, ''), 'Vizitator') || ': ' || left(new.body, 160),
    'https://valmex.md/Crm/chat.html',
    jsonb_build_object('conversation_id', new.conversation_id, 'message_id', new.id),
    'chat:message-' || new.id::text || ':' || p.id::text
  from public.profiles p
  where p.id = any(v_recipients)
    and p.active = true
    and coalesce((
      select pref.chat from public.crm_notification_preferences pref where pref.user_id = p.id
    ), true) = true
  on conflict(recipient_id,dedupe_key) do nothing;

  return new;
end;
$function$;

revoke all on function public.crm_notify_new_visitor_chat_message() from public, anon, authenticated;

-- Do not create project/task feed notifications for any archived parent record.
create or replace function public.crm_emit_project_task_notifications()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  recipient uuid;
  category_enabled boolean;
  event_label text;
  body_text text;
  dedupe text;
  target text;
begin
  if tg_table_name = 'projects' then
    if new.deleted_at is not null then return new; end if;
    if exists (
      select 1 from public.clients c
      where c.id = new.client_id and c.deleted_at is not null
    ) then return new; end if;

    if tg_op = 'INSERT' and coalesce(new.is_converted, true) = false then return new; end if;
    if tg_op = 'UPDATE' and new.is_converted is distinct from old.is_converted
       and coalesce(new.is_converted, false) = false then return new; end if;

    recipient := new.manager_id;
    if recipient is null or recipient = auth.uid() then return new; end if;

    if tg_op = 'INSERT' then
      event_label := 'project_assigned';
      body_text := 'Un proiect nou a fost atribuit: ' || coalesce(new.title, 'Proiect');
      dedupe := 'project:' || new.id::text || ':assigned:' || coalesce(new.manager_id::text, 'none');
    elsif tg_op = 'UPDATE' then
      if new.is_converted is distinct from old.is_converted and coalesce(new.is_converted, false) = true then
        event_label := 'project_converted';
        body_text := 'Oferta a fost transformată în proiect: ' || coalesce(new.title, 'Proiect');
        dedupe := 'project:' || new.id::text || ':converted:' || txid_current()::text;
      elsif new.manager_id is distinct from old.manager_id and new.manager_id is not null then
        event_label := 'project_assigned';
        body_text := 'Proiect atribuit: ' || coalesce(new.title, 'Proiect');
        dedupe := 'project:' || new.id::text || ':assigned:' || new.manager_id::text || ':' || txid_current()::text;
      elsif new.status is distinct from old.status
         or new.estimated_start is distinct from old.estimated_start
         or new.estimated_end is distinct from old.estimated_end then
        event_label := 'project_updated';
        body_text := 'Proiect actualizat: ' || coalesce(new.title, 'Proiect') || ' (' || coalesce(new.status, '') || ')';
        dedupe := 'project:' || new.id::text || ':update:' || txid_current()::text;
      else
        return new;
      end if;
    else
      return new;
    end if;

    target := '/Crm/fisa-proiect.html?id=' || new.id::text;
    select coalesce(p.project, true) into category_enabled
    from public.crm_notification_preferences p where p.user_id = recipient;
    if category_enabled is false then return new; end if;
    if not exists (select 1 from public.profiles pr where pr.id = recipient and pr.active = true) then return new; end if;

    insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
    values (
      recipient, event_label, 'project', 'Actualizare proiect', body_text, target,
      jsonb_build_object('project_id', new.id), dedupe
    )
    on conflict(recipient_id,dedupe_key) do nothing;

  elsif tg_table_name = 'tasks' then
    if new.project_id is not null and exists (
      select 1
      from public.projects p
      join public.clients c on c.id = p.client_id
      where p.id = new.project_id and (p.deleted_at is not null or c.deleted_at is not null)
    ) then return new; end if;

    if new.client_id is not null and exists (
      select 1 from public.clients c
      where c.id = new.client_id and c.deleted_at is not null
    ) then return new; end if;

    recipient := new.assigned_to;
    if recipient is null or recipient = auth.uid() then return new; end if;

    if tg_op = 'INSERT' then
      event_label := 'task_assigned';
      body_text := 'Sarcină nouă: ' || coalesce(new.title, 'Sarcină');
      dedupe := 'task:' || new.id::text || ':assigned:' || recipient::text;
    elsif tg_op = 'UPDATE' then
      if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
        event_label := 'task_assigned';
        body_text := 'Sarcină atribuită: ' || coalesce(new.title, 'Sarcină');
        dedupe := 'task:' || new.id::text || ':assigned:' || recipient::text || ':' || txid_current()::text;
      elsif new.status is distinct from old.status or new.due_at is distinct from old.due_at then
        event_label := 'task_updated';
        body_text := 'Sarcină actualizată: ' || coalesce(new.title, 'Sarcină');
        dedupe := 'task:' || new.id::text || ':update:' || txid_current()::text;
      else
        return new;
      end if;
    else
      return new;
    end if;

    target := '/Crm/sarcini.html?task=' || new.id::text;
    select coalesce(p.task, true) into category_enabled
    from public.crm_notification_preferences p where p.user_id = recipient;
    if category_enabled is false then return new; end if;
    if not exists (select 1 from public.profiles pr where pr.id = recipient and pr.active = true) then return new; end if;

    insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
    values (
      recipient, event_label, 'task', 'Actualizare sarcină', body_text, target,
      jsonb_build_object('task_id', new.id, 'project_id', new.project_id), dedupe
    )
    on conflict(recipient_id,dedupe_key) do nothing;
  end if;

  return new;
end;
$function$;

-- Block FCM queueing for archived projects and tasks attached to archived parents.
create or replace function public.crm_queue_fcm_event()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'net', 'vault'
as $function$
declare
  v_category text;
  v_event_key text;
  v_secret text;
  v_operation text := tg_op;
begin
  if tg_table_name = 'quotations' then
    if tg_op <> 'INSERT' or coalesce(new.is_current, true) = false then return new; end if;
    if new.client_id is not null and exists (
      select 1 from public.clients c where c.id = new.client_id and c.deleted_at is not null
    ) then return new; end if;
    if new.project_id is not null and not exists (
      select 1 from public.projects p
      join public.clients c on c.id = p.client_id
      where p.id = new.project_id and p.deleted_at is null and c.deleted_at is null
    ) then return new; end if;
    v_category := 'offer';
    v_event_key := 'offer:' || new.id::text || ':created:v' || coalesce(new.version, 1)::text;

  elsif tg_table_name = 'tasks' then
    if new.project_id is not null and exists (
      select 1
      from public.projects p
      join public.clients c on c.id = p.client_id
      where p.id = new.project_id and (p.deleted_at is not null or c.deleted_at is not null)
    ) then return new; end if;
    if new.client_id is not null and exists (
      select 1 from public.clients c where c.id = new.client_id and c.deleted_at is not null
    ) then return new; end if;

    if tg_op = 'INSERT' then
      if new.assigned_to is null then return new; end if;
      v_category := 'task';
      v_event_key := 'task:' || new.id::text || ':created:' || new.assigned_to::text;
    elsif new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
      v_category := 'task';
      v_event_key := 'task:' || new.id::text || ':assigned:' || new.assigned_to::text || ':' || txid_current()::text;
    elsif new.status is distinct from old.status or new.due_at is distinct from old.due_at then
      if new.assigned_to is null then return new; end if;
      v_category := 'task';
      v_event_key := 'task:' || new.id::text || ':updated:' || txid_current()::text;
    else
      return new;
    end if;

  elsif tg_table_name = 'projects' then
    if new.deleted_at is not null then return new; end if;
    if exists (
      select 1 from public.clients c where c.id = new.client_id and c.deleted_at is not null
    ) then return new; end if;

    if tg_op = 'INSERT' then
      if new.manager_id is null then return new; end if;
      v_category := 'project';
      v_event_key := 'project:' || new.id::text || ':created:' || new.manager_id::text;
    elsif new.manager_id is distinct from old.manager_id and new.manager_id is not null then
      v_category := 'project';
      v_event_key := 'project:' || new.id::text || ':assigned:' || new.manager_id::text || ':' || txid_current()::text;
    elsif new.status is distinct from old.status
       or new.estimated_start is distinct from old.estimated_start
       or new.estimated_end is distinct from old.estimated_end then
      if new.manager_id is null then return new; end if;
      v_category := 'project';
      v_event_key := 'project:' || new.id::text || ':updated:' || txid_current()::text;
    else
      return new;
    end if;
  else
    return new;
  end if;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'valmex_cron_secret'
  limit 1;

  if v_secret is null or v_secret = '' then
    raise warning 'VALMEX FCM cron secret unavailable; event % was not queued.', v_event_key;
    return new;
  end if;

  perform net.http_post(
    url := 'https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-fcm-events',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-valmex-cron-secret', v_secret
    ),
    body := jsonb_build_object(
      'category', v_category,
      'record_id', new.id::text,
      'operation', v_operation,
      'event_key', v_event_key
    ),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  raise warning 'VALMEX FCM event queue failed for %.%: %', tg_table_name, coalesce(new.id::text, 'unknown'), sqlerrm;
  return new;
end;
$function$;

-- Stop future chat notices when the conversation's client or project is archived.
-- The function above is the only producer for public visitor-message feed notifications.
-- Run the existing archived records through the same notification purge once.
do $function$
declare
  item record;
begin
  for item in select p.id from public.projects p where p.deleted_at is not null loop
    perform public.purge_crm_notifications_for_archived_record('project', item.id);
  end loop;
  for item in select c.id from public.clients c where c.deleted_at is not null loop
    perform public.purge_crm_notifications_for_archived_record('client', item.id);
  end loop;
end;
$function$;

-- Enable Realtime for shared CRM data needed by dashboards and live module refreshes.
do $function$
declare
  table_name text;
begin
  foreach table_name in array array[
    'clients','projects','tasks','contracts','payments','quotations',
    'crm_reminders','documents','measurements','project_materials',
    'warranties','project_photos'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables pt
      where pt.pubname = 'supabase_realtime'
        and pt.schemaname = 'public'
        and pt.tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$function$;
