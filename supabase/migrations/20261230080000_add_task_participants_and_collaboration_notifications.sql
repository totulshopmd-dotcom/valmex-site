
alter table public.tasks
  add column if not exists participant_ids uuid[] not null default '{}'::uuid[];

alter table public.tasks
  drop constraint if exists tasks_participant_limit_check,
  add constraint tasks_participant_limit_check
    check (cardinality(participant_ids) <= 10);

create index if not exists idx_tasks_participant_ids
  on public.tasks using gin (participant_ids);

create or replace function public.guard_task_participants()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  can_manage boolean;
  distinct_count integer;
  active_count integer;
  participant_count integer;
begin
  can_manage :=
    public.current_user_role() = any(array['administrator'::text,'responsabil_santier'::text])
    or public.has_crm_permission('tasks.manage'::text);

  new.participant_ids := coalesce(new.participant_ids, '{}'::uuid[]);
  if new.assigned_to is not null then
    new.participant_ids := array_remove(new.participant_ids, new.assigned_to);
  end if;

  participant_count := cardinality(new.participant_ids);
  if participant_count > 10 then
    raise exception 'O sarcină poate avea maximum 10 participanți.';
  end if;

  select count(distinct value) into distinct_count
  from unnest(new.participant_ids) as value;
  if distinct_count <> participant_count then
    raise exception 'Lista participanților conține persoane duplicate.';
  end if;

  if participant_count > 0 then
    select count(*) into active_count
    from public.profiles
    where active = true and id = any(new.participant_ids);
    if active_count <> participant_count then
      raise exception 'Toți participanții trebuie să aibă conturi CRM active.';
    end if;
  end if;

  if tg_op = 'UPDATE' and new.participant_ids is distinct from old.participant_ids
     and not can_manage then
    raise exception 'Doar utilizatorii autorizați pot modifica participanții sarcinii.';
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_task_participants on public.tasks;
create trigger guard_task_participants
before insert or update of participant_ids, assigned_to
on public.tasks
for each row execute function public.guard_task_participants();

drop policy if exists "Task participants view tasks" on public.tasks;
create policy "Task participants view tasks"
on public.tasks for select to authenticated
using (participant_ids @> array[(select auth.uid())]::uuid[]);

drop policy if exists "Task participants view comments" on public.task_comments;
create policy "Task participants view comments"
on public.task_comments for select to authenticated
using (
  exists (
    select 1 from public.tasks t
    where t.id = task_comments.task_id
      and t.participant_ids @> array[(select auth.uid())]::uuid[]
  )
);

drop policy if exists "Task participants add comments" on public.task_comments;
create policy "Task participants add comments"
on public.task_comments for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.tasks t
    where t.id = task_comments.task_id
      and t.participant_ids @> array[(select auth.uid())]::uuid[]
  )
);

drop policy if exists "Task participants read attachments" on storage.objects;
create policy "Task participants read attachments"
on storage.objects for select to authenticated
using (
  bucket_id = 'valmex-task-comments'
  and exists (
    select 1
    from public.task_comments c
    join public.tasks t on t.id = c.task_id
    where t.id::text = (storage.foldername(name))[1]
      and c.id::text = (storage.foldername(name))[2]
      and t.participant_ids @> array[(select auth.uid())]::uuid[]
  )
);

drop policy if exists "Task participants upload attachments" on storage.objects;
create policy "Task participants upload attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'valmex-task-comments'
  and exists (
    select 1
    from public.task_comments c
    join public.tasks t on t.id = c.task_id
    where t.id::text = (storage.foldername(name))[1]
      and c.id::text = (storage.foldername(name))[2]
      and c.created_by = (select auth.uid())
      and t.participant_ids @> array[(select auth.uid())]::uuid[]
  )
);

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
begin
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
    if cardinality(new_participants) = 0 and not schedule_changed then
      return new;
    end if;
  end if;

  if tg_op = 'UPDATE' and schedule_changed then
    for recipient in
      select distinct x from (
        select unnest(coalesce(new.participant_ids, '{}'::uuid[])) as x
        union all select new.assigned_to where new.assigned_to is not null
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

drop trigger if exists crm_task_collaborator_notifications on public.tasks;
create trigger crm_task_collaborator_notifications
after insert or update on public.tasks
for each row execute function public.crm_notify_task_collaborators();

create or replace function public.crm_queue_task_collaborator_fcm()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'net', 'vault'
as $function$
declare
  v_secret text;
  recipients uuid[];
  event_key text;
begin
  if new.project_id is not null and exists (
    select 1 from public.projects p
    join public.clients c on c.id = p.client_id
    where p.id = new.project_id and (p.deleted_at is not null or c.deleted_at is not null)
  ) then return new; end if;
  if new.client_id is not null and exists (
    select 1 from public.clients c where c.id = new.client_id and c.deleted_at is not null
  ) then return new; end if;

  if tg_op = 'INSERT' then
    recipients := array_remove(coalesce(new.participant_ids, '{}'::uuid[]), new.assigned_to);
  elsif new.participant_ids is distinct from old.participant_ids then
    select coalesce(array_agg(x), '{}'::uuid[]) into recipients
    from unnest(coalesce(new.participant_ids, '{}'::uuid[])) as x
    where not (x = any(coalesce(old.participant_ids, '{}'::uuid[])))
      and x is distinct from new.assigned_to;
  elsif new.starts_at is distinct from old.starts_at then
    recipients := array_remove(coalesce(new.participant_ids, '{}'::uuid[]), null);
    if new.assigned_to is not null then recipients := array_append(recipients, new.assigned_to); end if;
  else
    return new;
  end if;

  if cardinality(coalesce(recipients, '{}'::uuid[])) = 0 then return new; end if;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets where name = 'valmex_cron_secret' limit 1;
  if v_secret is null or v_secret = '' then
    raise warning 'VALMEX FCM cron secret unavailable for task collaborators.';
    return new;
  end if;

  event_key := 'task:' || new.id::text || ':collaborators:' || txid_current()::text;
  perform net.http_post(
    url := 'https://qejnbbzhpvfjeqzwotwt.supabase.co/functions/v1/valmex-fcm-events',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-valmex-cron-secret',v_secret
    ),
    body := jsonb_build_object(
      'category','task',
      'record_id',new.id::text,
      'operation',case when tg_op='INSERT' then 'INSERT' else 'UPDATE' end,
      'event_key',event_key,
      'recipient_ids',to_jsonb(recipients)
    ),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  raise warning 'VALMEX collaborator FCM queue failed for task %: %', coalesce(new.id::text,'unknown'), sqlerrm;
  return new;
end;
$function$;

drop trigger if exists crm_fcm_task_collaborator_events on public.tasks;
create trigger crm_fcm_task_collaborator_events
after insert or update on public.tasks
for each row execute function public.crm_queue_task_collaborator_fcm();

comment on column public.tasks.participant_ids is
  'Additional active CRM users collaborating on this task; assigned_to remains the single owner.';
