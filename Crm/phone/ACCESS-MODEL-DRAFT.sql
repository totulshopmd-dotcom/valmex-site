-- VALMEX Phone: draft schema and access-control migration
-- REVIEW ONLY: committed to feature branch, NOT applied to live Supabase.
-- Approved model: administrator sees all; employee sees calls where employee_id
-- or assigned_to equals auth.uid(); recordings also require phone.recordings.
-- No employee permissions are granted automatically. PBX events are backend-only.

begin;

create table if not exists public.phone_calls (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'moldcell',
  provider_call_id text not null,
  direction text not null check (direction in ('incoming','outgoing','internal')),
  from_number text,
  to_number text,
  contact_id uuid references public.clients(id) on delete set null,
  employee_id uuid references public.profiles(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  status text not null default 'ringing'
    check (status in ('ringing','active','answered','missed','rejected','completed','failed','cancelled')),
  started_at timestamptz,
  answered_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  recording_status text not null default 'pending'
    check (recording_status in ('pending','available','unavailable','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phone_calls_provider_call_unique unique (provider, provider_call_id)
);

create index if not exists phone_calls_employee_started_idx on public.phone_calls (employee_id, started_at desc);
create index if not exists phone_calls_assigned_started_idx on public.phone_calls (assigned_to, started_at desc);
create index if not exists phone_calls_contact_started_idx on public.phone_calls (contact_id, started_at desc);

create table if not exists public.phone_recordings (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.phone_calls(id) on delete cascade,
  storage_bucket text not null default 'valmex-call-recordings',
  storage_path text not null,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  retention_until timestamptz,
  created_at timestamptz not null default now(),
  constraint phone_recordings_storage_path_unique unique (storage_bucket, storage_path)
);
create index if not exists phone_recordings_call_idx on public.phone_recordings (call_id);

-- PBX user/extension mapping is maintained by administrators only.
-- Display names are always joined from profiles.full_name; no duplicate employee names.
create table if not exists public.phone_provider_users (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'moldcell',
  profile_id uuid not null references public.profiles(id) on delete cascade,
  provider_user_id text,
  extension text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phone_provider_users_provider_profile_unique unique (provider, profile_id),
  constraint phone_provider_users_provider_extension_unique unique (provider, extension),
  constraint phone_provider_users_has_identifier check (
    nullif(btrim(coalesce(provider_user_id, '')), '') is not null
    or nullif(btrim(coalesce(extension, '')), '') is not null
  )
);
create index if not exists phone_provider_users_profile_idx on public.phone_provider_users (profile_id);

create table if not exists public.phone_provider_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'moldcell',
  provider_event_id text,
  provider_call_id text,
  event_type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null default 'received'
    check (processing_status in ('received','processed','ignored','failed')),
  payload jsonb not null default '{}'::jsonb,
  constraint phone_provider_events_provider_event_unique unique (provider, provider_event_id)
);
create index if not exists phone_provider_events_call_idx on public.phone_provider_events (provider, provider_call_id, received_at desc);

alter table public.phone_calls enable row level security;
alter table public.phone_recordings enable row level security;
alter table public.phone_provider_events enable row level security;
alter table public.phone_provider_users enable row level security;

revoke all on public.phone_calls from anon, authenticated;
revoke all on public.phone_recordings from anon, authenticated;
revoke all on public.phone_provider_events from anon, authenticated;
revoke all on public.phone_provider_users from anon, authenticated;
grant select on public.phone_calls to authenticated;
grant select on public.phone_recordings to authenticated;
grant select, insert, update, delete on public.phone_provider_users to authenticated;

drop policy if exists "phone_calls_select_scoped" on public.phone_calls;
create policy "phone_calls_select_scoped"
on public.phone_calls for select to authenticated
using (
  public.has_crm_permission('phone.access')
  and (
    public.current_user_role() in ('administrator','admin')
    or employee_id = (select auth.uid())
    or assigned_to = (select auth.uid())
  )
);

drop policy if exists "phone_recordings_select_scoped" on public.phone_recordings;
create policy "phone_provider_users_admin_all"
on public.phone_provider_users for all to authenticated
using (public.current_user_role() in ('administrator','admin'))
with check (public.current_user_role() in ('administrator','admin'));

create policy "phone_recordings_select_scoped"
on public.phone_recordings for select to authenticated
using (
  public.has_crm_permission('phone.access')
  and public.has_crm_permission('phone.recordings')
  and exists (
    select 1 from public.phone_calls c
    where c.id = phone_recordings.call_id
      and (
        public.current_user_role() = 'administrator'
        or c.employee_id = (select auth.uid())
        or c.assigned_to = (select auth.uid())
      )
  )
);

-- Provider event payloads, including any provider recording URL, remain backend-only.
-- Do not expose service_role in browser code. Use server validation or private Storage
-- signed URLs when presenting an audio recording to an authorized user.

commit;
