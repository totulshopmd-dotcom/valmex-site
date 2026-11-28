-- VALMEX persistent notification feed and per-user preferences
create table if not exists public.crm_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  event_type text not null check (event_type in ('chat','lead','offer','followup','task','project','system')),
  title text not null,
  body text not null default '',
  target_url text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  dedupe_key text not null,
  unique (recipient_id, dedupe_key)
);
create index if not exists crm_notifications_recipient_created_idx on public.crm_notifications(recipient_id, created_at desc);
create index if not exists crm_notifications_unread_idx on public.crm_notifications(recipient_id, created_at desc) where read_at is null;
alter table public.crm_notifications enable row level security;
revoke all on public.crm_notifications from anon;
grant select on public.crm_notifications to authenticated;
grant update (read_at) on public.crm_notifications to authenticated;
drop policy if exists crm_notifications_select_own on public.crm_notifications;
create policy crm_notifications_select_own on public.crm_notifications for select to authenticated using (recipient_id = auth.uid());
drop policy if exists crm_notifications_mark_read_own on public.crm_notifications;
create policy crm_notifications_mark_read_own on public.crm_notifications for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

create table if not exists public.crm_notification_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 chat boolean not null default true,
 lead boolean not null default true,
 offer boolean not null default true,
 followup boolean not null default true,
 task boolean not null default true,
 project boolean not null default true,
 push_enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table public.crm_notification_preferences enable row level security;
revoke all on public.crm_notification_preferences from anon;
grant select, insert, update on public.crm_notification_preferences to authenticated;
drop policy if exists crm_notification_preferences_own on public.crm_notification_preferences;
create policy crm_notification_preferences_own on public.crm_notification_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Own-feed inserts for authenticated reminder events.
grant insert on public.crm_notifications to authenticated;
drop policy if exists crm_notifications_insert_own on public.crm_notifications;
create policy crm_notifications_insert_own on public.crm_notifications for insert to authenticated with check (recipient_id = auth.uid());
