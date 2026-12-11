-- Keep notification feed rows aligned when CRM records are hard-deleted.
-- Client/project archives remain soft-deleted; their linked notifications are handled by
-- purge_crm_notifications_for_archived_record().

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
    delete from public.crm_notifications n
    where n.payload ->> 'task_id' = v_id
       or (n.payload ->> 'entity_type' = 'task' and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'quotations' then
    delete from public.crm_notifications n
    where n.payload ->> 'quotation_id' = v_id
       or n.payload ->> 'offer_id' = v_id
       or (n.payload ->> 'entity_type' in ('offer','quotation') and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'crm_reminders' then
    delete from public.crm_notifications n
    where n.payload ->> 'reminder_id' = v_id;

  elsif tg_table_name = 'chat_conversations' then
    delete from public.crm_notifications n
    where n.payload ->> 'conversation_id' = v_id
       or (n.payload ->> 'entity_type' = 'chat' and n.payload ->> 'entity_id' = v_id);

  elsif tg_table_name = 'lead_events' then
    delete from public.crm_notifications n
    where n.payload ->> 'lead_id' = v_id
       or n.payload ->> 'form_id' = v_id
       or (n.event_type = 'lead' and n.payload ->> 'entity_id' = v_id);
  end if;

  return old;
end;
$function$;

revoke all on function public.purge_crm_notifications_after_delete() from public, anon, authenticated;

drop trigger if exists purge_notifications_before_client_delete on public.clients;
create trigger purge_notifications_before_client_delete
before delete on public.clients
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_before_project_delete on public.projects;
create trigger purge_notifications_before_project_delete
before delete on public.projects
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_after_task_delete on public.tasks;
create trigger purge_notifications_after_task_delete
after delete on public.tasks
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_after_quotation_delete on public.quotations;
create trigger purge_notifications_after_quotation_delete
after delete on public.quotations
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_after_reminder_delete on public.crm_reminders;
create trigger purge_notifications_after_reminder_delete
after delete on public.crm_reminders
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_after_conversation_delete on public.chat_conversations;
create trigger purge_notifications_after_conversation_delete
after delete on public.chat_conversations
for each row execute function public.purge_crm_notifications_after_delete();

drop trigger if exists purge_notifications_after_lead_delete on public.lead_events;
create trigger purge_notifications_after_lead_delete
after delete on public.lead_events
for each row execute function public.purge_crm_notifications_after_delete();
