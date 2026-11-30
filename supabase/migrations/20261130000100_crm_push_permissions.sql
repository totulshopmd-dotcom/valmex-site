-- VALMEX notification distribution permissions per employee/event
create table if not exists public.crm_push_permissions (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.profiles(id) on delete cascade,
 event_type text not null check(event_type in ('chat','lead','offer','form','task','project','system')),
 enabled boolean not null default false,
 updated_by uuid references public.profiles(id),
 updated_at timestamptz not null default now(),
 unique(employee_id,event_type)
);
alter table public.crm_push_permissions enable row level security;
revoke all on public.crm_push_permissions from anon;
grant select,insert,update,delete on public.crm_push_permissions to authenticated;
drop policy if exists crm_push_permissions_admin_manage on public.crm_push_permissions;
create policy crm_push_permissions_admin_manage on public.crm_push_permissions for all to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='administrator' and p.active=true)) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='administrator' and p.active=true));
drop policy if exists crm_push_permissions_own_read on public.crm_push_permissions;
create policy crm_push_permissions_own_read on public.crm_push_permissions for select to authenticated using (employee_id=auth.uid());
