create or replace function public.crm_queue_fcm_event()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog','public','net','vault'
as $function$
declare
  v_category text;
  v_event_key text;
  v_secret text;
  v_operation text := tg_op;
begin
  if tg_table_name = 'quotations' then
    if tg_op <> 'INSERT' or coalesce(new.is_current,true) = false then return new; end if;
    v_category := 'offer';
    v_event_key := 'offer:' || new.id::text || ':created:v' || coalesce(new.version,1)::text;

  elsif tg_table_name = 'tasks' then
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
      'Content-Type','application/json',
      'x-valmex-cron-secret',v_secret
    ),
    body := jsonb_build_object(
      'category',v_category,
      'record_id',new.id::text,
      'operation',v_operation,
      'event_key',v_event_key
    ),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  raise warning 'VALMEX FCM event queue failed for %.%: %',tg_table_name,coalesce(new.id::text,'unknown'),sqlerrm;
  return new;
end;
$function$;

revoke execute on function public.crm_queue_fcm_event() from public, anon, authenticated;

drop trigger if exists crm_fcm_offer_events on public.quotations;
create trigger crm_fcm_offer_events
after insert on public.quotations
for each row execute function public.crm_queue_fcm_event();

drop trigger if exists crm_fcm_task_events on public.tasks;
create trigger crm_fcm_task_events
after insert or update on public.tasks
for each row execute function public.crm_queue_fcm_event();

drop trigger if exists crm_fcm_project_events on public.projects;
create trigger crm_fcm_project_events
after insert or update on public.projects
for each row execute function public.crm_queue_fcm_event();
