-- Allow CRM users with project permissions to access only the photo files
-- linked to project_photos records or uploaded into a valid project photo folder.
-- The valmex-clienti bucket remains private.

drop policy if exists "VALMEX project viewers read photo files" on storage.objects;

create policy "VALMEX project viewers read photo files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'valmex-clienti'
  and (
    (select public.current_user_role()) = 'administrator'
    or (
      (select public.has_crm_permission('projects.view'))
      and exists (
        select 1
        from public.project_photos ph
        where ph.storage_path = objects.name
      )
    )
  )
);

drop policy if exists "VALMEX project editors upload photo files" on storage.objects;

create policy "VALMEX project editors upload photo files"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'valmex-clienti'
  and name ~* '^[0-9a-f-]{36}/[0-9a-f-]{36}/fotografii/[^/]+$'
  and (select public.has_crm_permission('projects.edit'))
  and exists (
    select 1
    from public.projects p
    where p.id::text = split_part(name, '/', 2)
      and p.client_id::text = split_part(name, '/', 1)
  )
);
