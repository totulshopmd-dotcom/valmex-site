-- VALMEX CRM: Firebase Cloud Messaging device registrations
create table if not exists public.crm_fcm_devices (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 fcm_token text not null unique,
 device_label text,
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
alter table public.crm_fcm_devices enable row level security;
revoke all on public.crm_fcm_devices from anon;
grant select,insert,update,delete on public.crm_fcm_devices to authenticated;
drop policy if exists crm_fcm_devices_self_select on public.crm_fcm_devices;
create policy crm_fcm_devices_self_select on public.crm_fcm_devices for select to authenticated using (user_id=auth.uid());
drop policy if exists crm_fcm_devices_self_insert on public.crm_fcm_devices;
create policy crm_fcm_devices_self_insert on public.crm_fcm_devices for insert to authenticated with check (user_id=auth.uid());
drop policy if exists crm_fcm_devices_self_update on public.crm_fcm_devices;
create policy crm_fcm_devices_self_update on public.crm_fcm_devices for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists crm_fcm_devices_self_delete on public.crm_fcm_devices;
create policy crm_fcm_devices_self_delete on public.crm_fcm_devices for delete to authenticated using (user_id=auth.uid());
