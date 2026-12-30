
-- Recurring task batches should emit one notification/push event, not one per occurrence.
drop trigger if exists crm_task_notifications on public.tasks;
drop trigger if exists crm_fcm_task_events on public.tasks;
drop trigger if exists crm_task_collaborator_notifications on public.tasks;
drop trigger if exists crm_fcm_task_collaborator_events on public.tasks;

create trigger crm_task_notifications_insert
after insert on public.tasks
for each row
when (new.recurrence_series_id is null or new.recurrence_index = 0)
execute function public.crm_emit_project_task_notifications();

create trigger crm_task_notifications_update
after update on public.tasks
for each row
when (
  current_setting('valmex.task_series_notification_anchor', true) is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_emit_project_task_notifications();

create trigger crm_fcm_task_events_insert
after insert on public.tasks
for each row
when (new.recurrence_series_id is null or new.recurrence_index = 0)
execute function public.crm_queue_fcm_event();

create trigger crm_fcm_task_events_update
after update on public.tasks
for each row
when (
  current_setting('valmex.task_series_notification_anchor', true) is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_queue_fcm_event();

create trigger crm_task_collaborator_notifications_insert
after insert on public.tasks
for each row
when (new.recurrence_series_id is null or new.recurrence_index = 0)
execute function public.crm_notify_task_collaborators();

create trigger crm_task_collaborator_notifications_update
after update on public.tasks
for each row
when (
  current_setting('valmex.task_series_notification_anchor', true) is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_notify_task_collaborators();

create trigger crm_fcm_task_collaborator_events_insert
after insert on public.tasks
for each row
when (new.recurrence_series_id is null or new.recurrence_index = 0)
execute function public.crm_queue_task_collaborator_fcm();

create trigger crm_fcm_task_collaborator_events_update
after update on public.tasks
for each row
when (
  current_setting('valmex.task_series_notification_anchor', true) is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_queue_task_collaborator_fcm();

create or replace function public.valmex_update_task_series(
  p_series_id uuid,
  p_from_index integer,
  p_payload jsonb,
  p_starts_shift_minutes integer default 0,
  p_due_shift_minutes integer default 0
)
returns integer
language plpgsql
set search_path = 'pg_catalog', 'public'
as $function$
declare
  can_manage boolean;
  updated_count integer := 0;
  anchor_task_id uuid;
begin
  can_manage :=
    public.current_user_role() = any(array['administrator'::text,'responsabil_santier'::text])
    or public.has_crm_permission('tasks.manage'::text);

  if not can_manage then
    raise exception 'Nu ai permisiunea de a modifica o serie recurentă.';
  end if;
  if p_series_id is null or p_from_index is null or p_from_index < 0 then
    raise exception 'Identificatorul sau poziția seriei nu este validă.';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Datele modificării seriei nu sunt valide.';
  end if;
  if p_payload ? 'participant_ids' and jsonb_typeof(p_payload->'participant_ids') <> 'array' then
    raise exception 'Lista participanților nu este validă.';
  end if;
  if p_payload ? 'checklist' and jsonb_typeof(p_payload->'checklist') <> 'array' then
    raise exception 'Lista de verificare nu este validă.';
  end if;

  select t.id into anchor_task_id
  from public.tasks t
  where t.recurrence_series_id = p_series_id
    and t.recurrence_index >= p_from_index
    and t.archived_at is null
  order by t.recurrence_index
  limit 1;

  if anchor_task_id is null then
    raise exception 'Nu există apariții active în seria selectată.';
  end if;

  perform set_config('valmex.task_series_notification_anchor', anchor_task_id::text, true);

  update public.tasks t
  set
    title = case when p_payload ? 'title' then p_payload->>'title' else t.title end,
    description = case when p_payload ? 'description' then p_payload->>'description' else t.description end,
    activity_type = case when p_payload ? 'activity_type' then p_payload->>'activity_type' else t.activity_type end,
    starts_at = case
      when not (p_payload ? 'starts_at') then t.starts_at
      when p_payload->>'starts_at' is null then null
      when t.starts_at is null then (p_payload->>'starts_at')::timestamptz
      else t.starts_at + make_interval(mins => coalesce(p_starts_shift_minutes,0))
    end,
    due_at = case
      when not (p_payload ? 'due_at') then t.due_at
      when p_payload->>'due_at' is null then null
      when t.due_at is null then (p_payload->>'due_at')::timestamptz
      else t.due_at + make_interval(mins => coalesce(p_due_shift_minutes,0))
    end,
    duration_minutes = case when p_payload ? 'duration_minutes' then (p_payload->>'duration_minutes')::integer else t.duration_minutes end,
    location = case when p_payload ? 'location' then p_payload->>'location' else t.location end,
    checklist = case when p_payload ? 'checklist' then p_payload->'checklist' else t.checklist end,
    priority = case when p_payload ? 'priority' then p_payload->>'priority' else t.priority end,
    status = case when p_payload ? 'status' then p_payload->>'status' else t.status end,
    project_id = case when p_payload ? 'project_id' then nullif(p_payload->>'project_id','')::uuid else t.project_id end,
    client_id = case when p_payload ? 'client_id' then nullif(p_payload->>'client_id','')::uuid else t.client_id end,
    assigned_to = case when p_payload ? 'assigned_to' then nullif(p_payload->>'assigned_to','')::uuid else t.assigned_to end,
    participant_ids = case
      when p_payload ? 'participant_ids' then
        coalesce(array(
          select value::uuid from jsonb_array_elements_text(p_payload->'participant_ids') as value
        ),'{}'::uuid[])
      else t.participant_ids
    end
  where t.recurrence_series_id = p_series_id
    and t.recurrence_index >= p_from_index
    and t.archived_at is null;

  get diagnostics updated_count = row_count;
  perform set_config('valmex.task_series_notification_anchor','',true);
  if updated_count = 0 then
    raise exception 'Nu există apariții active în seria selectată.';
  end if;
  return updated_count;
end;
$function$;

revoke all on function public.valmex_update_task_series(uuid,integer,jsonb,integer,integer) from public, anon;
grant execute on function public.valmex_update_task_series(uuid,integer,jsonb,integer,integer) to authenticated;
