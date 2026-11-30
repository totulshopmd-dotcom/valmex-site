-- Tighten FCM device/permission RLS and prevent direct RPC execution of trigger-only chat function.
drop policy if exists crm_push_permissions_admin_manage on public.crm_push_permissions;
drop policy if exists crm_push_permissions_own_read on public.crm_push_permissions;

create policy crm_push_permissions_select on public.crm_push_permissions
for select to authenticated
using (
  employee_id = (select auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrator'
      and p.active = true
  )
);

create policy crm_push_permissions_admin_insert on public.crm_push_permissions
for insert to authenticated
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrator'
      and p.active = true
  )
);

create policy crm_push_permissions_admin_update on public.crm_push_permissions
for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrator'
      and p.active = true
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrator'
      and p.active = true
  )
);

create policy crm_push_permissions_admin_delete on public.crm_push_permissions
for delete to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrator'
      and p.active = true
  )
);

drop policy if exists crm_fcm_devices_self_select on public.crm_fcm_devices;
drop policy if exists crm_fcm_devices_self_insert on public.crm_fcm_devices;
drop policy if exists crm_fcm_devices_self_update on public.crm_fcm_devices;
drop policy if exists crm_fcm_devices_self_delete on public.crm_fcm_devices;

create policy crm_fcm_devices_self_select on public.crm_fcm_devices
for select to authenticated using (user_id = (select auth.uid()));

create policy crm_fcm_devices_self_insert on public.crm_fcm_devices
for insert to authenticated with check (user_id = (select auth.uid()));

create policy crm_fcm_devices_self_update on public.crm_fcm_devices
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy crm_fcm_devices_self_delete on public.crm_fcm_devices
for delete to authenticated using (user_id = (select auth.uid()));

revoke execute on function public.crm_notify_new_visitor_chat_message() from public, anon, authenticated;
