-- Phone notifications: in-app feed, per-user preference and employee FCM authorization.
-- Prepared on the feature branch only; not applied to Supabase.

alter table public.crm_notifications
  drop constraint if exists crm_notifications_event_type_check;
alter table public.crm_notifications
  add constraint crm_notifications_event_type_check
  check (event_type in ('chat','lead','offer','followup','task','project','system','phone'));

alter table public.crm_notification_preferences
  add column if not exists phone boolean not null default true;

alter table public.crm_push_permissions
  drop constraint if exists crm_push_permissions_event_type_check;
alter table public.crm_push_permissions
  add constraint crm_push_permissions_event_type_check
  check (event_type in ('chat','lead','offer','form','task','project','system','phone'));
