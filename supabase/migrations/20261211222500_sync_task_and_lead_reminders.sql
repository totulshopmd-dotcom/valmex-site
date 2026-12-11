-- Prevent orphan task/lead reminders and notifications after hard deletion.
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
          select 1 from public.clients c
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
      and (
        r.entity_type is distinct from 'task'
        or exists (
          select 1
          from public.tasks t
          left join public.projects p on p.id = t.project_id
          left join public.clients c on c.id = t.client_id
          left join public.clients pc on pc.id = p.client_id
          where t.id = r.entity_id
            and t.status not in ('finalizata','anulata')
            and (t.project_id is null or (p.id is not null and p.deleted_at is null and pc.id is not null and pc.deleted_at is null))
            and (t.client_id is null or (c.id is not null and c.deleted_at is null))
        )
      )
      and (
        r.lead_event_id is null
        or exists (select 1 from public.lead_events le where le.id = r.lead_event_id)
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

create or replace function public.purge_crm_notifications_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id text;
begin
  v_id := to_jsonb(old) ->> 'id';
  if v_id is null then return old; end if;

  if tg_table_name in ('clients','projects') then
    perform public.purge_crm_notifications_for_archived_record(tg_table_name, v_id::uuid);

  elsif tg_table_name = 'tasks' then
    update public.crm_reminders
      set status = 'cancelled', notification_sent = true, notified_at = coalesce(notified_at, now()),
          claimed_at = null, updated_at = now()
      where entity_type = 'task' and entity_id = v_id::uuid and status = 'pending';
    delete from public.crm_notifications n
    where n.payload ->> 'task_id' = v_id
       or n.payload ->> 'reminder_id' in (
         select r.id::text from public.crm_reminders r where r.entity_type = 'task' and r.entity_id = v_id::uuid
       )
       or (n.payload ->> 'entity_type' = 'task' and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'quotations' then
    update public.crm_reminders
      set status = 'cancelled', notification_sent = true, notified_at = coalesce(notified_at, now()),
          claimed_at = null, updated_at = now()
      where quotation_id = v_id::uuid and status = 'pending';
    delete from public.crm_notifications n
    where n.payload ->> 'quotation_id' = v_id
       or n.payload ->> 'offer_id' = v_id
       or n.payload ->> 'reminder_id' in (
         select r.id::text from public.crm_reminders r where r.quotation_id = v_id::uuid
       )
       or (n.payload ->> 'entity_type' in ('offer','quotation') and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'crm_reminders' then
    delete from public.crm_notifications n
    where n.payload ->> 'reminder_id' = v_id;

  elsif tg_table_name = 'chat_conversations' then
    delete from public.crm_notifications n
    where n.payload ->> 'conversation_id' = v_id
       or (n.payload ->> 'entity_type' = 'chat' and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'lead_events' then
    update public.crm_reminders
      set status = 'cancelled', notification_sent = true, notified_at = coalesce(notified_at, now()),
          claimed_at = null, updated_at = now()
      where lead_event_id = v_id::uuid and status = 'pending';
    delete from public.crm_notifications n
    where n.payload ->> 'lead_id' = v_id
       or n.payload ->> 'form_id' = v_id
       or n.payload ->> 'reminder_id' in (
         select r.id::text from public.crm_reminders r where r.lead_event_id = v_id::uuid
       )
       or (n.event_type = 'lead' and n.payload ->> 'entity_id' = v_id);
  end if;

  return old;
end;
$function$;

revoke all on function public.purge_crm_notifications_after_delete() from public, anon, authenticated;
