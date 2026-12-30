
create or replace function public.crm_notify_task_collaborators()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  recipient uuid;
  new_participants uuid[];
  schedule_changed boolean := false;
  category_enabled boolean;
  event_label text;
  body_text text;
  dedupe text;
  assigned_also_needs_notice boolean := false;
begin
  if new.archived_at is not null then return new; end if;
  if new.project_id is not null and exists (
    select 1 from public.projects p
    join public.clients c on c.id = p.client_id
    where p.id = new.project_id and (p.deleted_at is not null or c.deleted_at is not null)
  ) then return new; end if;
  if new.client_id is not null and exists (
    select 1 from public.clients c where c.id = new.client_id and c.deleted_at is not null
  ) then return new; end if;

  if tg_op = 'INSERT' then
    new_participants := coalesce(new.participant_ids, '{}'::uuid[]);
  else
    select coalesce(array_agg(x), '{}'::uuid[]) into new_participants
    from unnest(coalesce(new.participant_ids, '{}'::uuid[])) as x
    where not (x = any(coalesce(old.participant_ids, '{}'::uuid[])));
    schedule_changed :=
      new.starts_at is distinct from old.starts_at
      or new.due_at is distinct from old.due_at
      or new.duration_minutes is distinct from old.duration_minutes
      or new.status is distinct from old.status;
    assigned_also_needs_notice :=
      (new.starts_at is distinct from old.starts_at
       or new.duration_minutes is distinct from old.duration_minutes)
      and new.due_at is not distinct from old.due_at
      and new.status is not distinct from old.status;
    if cardinality(new_participants) = 0 and not schedule_changed then
      return new;
    end if;
  end if;

  if tg_op = 'UPDATE' and schedule_changed then
    for recipient in
      select distinct x from (
        select unnest(coalesce(new.participant_ids, '{}'::uuid[])) as x
        union all
        select new.assigned_to where new.assigned_to is not null and assigned_also_needs_notice
      ) people
    loop
      if recipient = auth.uid() then continue; end if;
      select coalesce(p.task, true) into category_enabled
      from public.crm_notification_preferences p where p.user_id = recipient;
      if category_enabled is false then continue; end if;
      if not exists (select 1 from public.profiles pr where pr.id = recipient and pr.active = true) then continue; end if;
      event_label := 'task_schedule_updated';
      body_text := 'Programarea sarcinii a fost modificată: ' || coalesce(new.title, 'Sarcină');
      dedupe := 'task:' || new.id::text || ':schedule:' || recipient::text || ':' || txid_current()::text;
      insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
      values (recipient,event_label,'task','Programare modificată',body_text,
        '/Crm/sarcini.html?task='||new.id::text,
        jsonb_build_object('task_id',new.id,'starts_at',new.starts_at,'due_at',new.due_at),dedupe)
      on conflict(recipient_id,dedupe_key) do nothing;
    end loop;
  else
    foreach recipient in array new_participants
    loop
      if recipient = auth.uid() or recipient = new.assigned_to then continue; end if;
      select coalesce(p.task, true) into category_enabled
      from public.crm_notification_preferences p where p.user_id = recipient;
      if category_enabled is false then continue; end if;
      if not exists (select 1 from public.profiles pr where pr.id = recipient and pr.active = true) then continue; end if;
      event_label := 'task_participant_added';
      body_text := 'Ai fost adăugat ca participant: ' || coalesce(new.title, 'Sarcină');
      dedupe := 'task:' || new.id::text || ':participant:' || recipient::text || ':' ||
        case when tg_op = 'INSERT' then 'created' else txid_current()::text end;
      insert into public.crm_notifications(recipient_id,event_key,event_type,title,body,target_url,payload,dedupe_key)
      values (recipient,event_label,'task','Ai fost adăugat la o sarcină',body_text,
        '/Crm/sarcini.html?task='||new.id::text,
        jsonb_build_object('task_id',new.id,'project_id',new.project_id),dedupe)
      on conflict(recipient_id,dedupe_key) do nothing;
    end loop;
  end if;
  return new;
end;
$function$;
