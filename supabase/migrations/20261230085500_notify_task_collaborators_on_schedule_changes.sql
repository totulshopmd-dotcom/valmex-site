
create or replace function public.crm_queue_task_collaborator_fcm()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public', 'net', 'vault'
as $function$
declare
  v_secret text;
  recipients uuid[] := '{}'::uuid[];
  participant_changed boolean := false;
  starts_changed boolean := false;
  due_changed boolean := false;
  duration_changed boolean := false;
  status_changed boolean := false;
  schedule_changed boolean := false;
  event_key text;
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
    recipients := array_remove(coalesce(new.participant_ids, '{}'::uuid[]), new.assigned_to);
  else
    participant_changed := new.participant_ids is distinct from old.participant_ids;
    starts_changed := new.starts_at is distinct from old.starts_at;
    due_changed := new.due_at is distinct from old.due_at;
    duration_changed := new.duration_minutes is distinct from old.duration_minutes;
    status_changed := new.status is distinct from old.status;
    schedule_changed := starts_changed or due_changed or duration_changed or status_changed;

    if not participant_changed and not schedule_changed then return new; end if;

    if participant_changed then
      if schedule_changed then
        recipients := array_remove(coalesce(new.participant_ids, '{}'::uuid[]), new.assigned_to);
      else
        select coalesce(array_agg(x), '{}'::uuid[]) into recipients
        from unnest(coalesce(new.participant_ids, '{}'::uuid[])) as x
        where not (x = any(coalesce(old.participant_ids, '{}'::uuid[])))
          and x is distinct from new.assigned_to;
      end if;
    else
      recipients := array_remove(coalesce(new.participant_ids, '{}'::uuid[]), new.assigned_to);
    end if;

    -- The legacy task FCM trigger already notifies the assignee when due_at or status changes.
    -- Include the assignee here for start-time/duration-only changes.
    if (starts_changed or duration_changed)
       and not due_changed and not status_changed
       and new.assigned_to is not null then
      recipients := array_append(recipients, new.assigned_to);
    end if;
  end if;

  recipients := array(
    select distinct x from unnest(coalesce(recipients, '{}'::uuid[])) as x
    where x is not null
  );
  if cardinality(recipients) = 0 then return new; end if;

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
