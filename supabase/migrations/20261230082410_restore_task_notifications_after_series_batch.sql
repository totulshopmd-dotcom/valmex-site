
drop trigger if exists crm_task_notifications_update on public.tasks;
create trigger crm_task_notifications_update
after update on public.tasks
for each row
when (
  nullif(current_setting('valmex.task_series_notification_anchor', true),'') is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_emit_project_task_notifications();

drop trigger if exists crm_fcm_task_events_update on public.tasks;
create trigger crm_fcm_task_events_update
after update on public.tasks
for each row
when (
  nullif(current_setting('valmex.task_series_notification_anchor', true),'') is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_queue_fcm_event();

drop trigger if exists crm_task_collaborator_notifications_update on public.tasks;
create trigger crm_task_collaborator_notifications_update
after update on public.tasks
for each row
when (
  nullif(current_setting('valmex.task_series_notification_anchor', true),'') is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_notify_task_collaborators();

drop trigger if exists crm_fcm_task_collaborator_events_update on public.tasks;
create trigger crm_fcm_task_collaborator_events_update
after update on public.tasks
for each row
when (
  nullif(current_setting('valmex.task_series_notification_anchor', true),'') is null
  or new.id::text = current_setting('valmex.task_series_notification_anchor', true)
)
execute function public.crm_queue_task_collaborator_fcm();
