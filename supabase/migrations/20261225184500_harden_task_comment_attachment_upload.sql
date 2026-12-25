drop policy if exists "Comment authors upload task attachments" on storage.objects;
create policy "Comment authors upload task attachments"
on storage.objects for insert to authenticated
with check (
 bucket_id='valmex-task-comments'
 and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
 and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
 and exists (
  select 1
  from public.task_comments c
  join public.tasks t on t.id=c.task_id
  where t.id::text=(storage.foldername(name))[1]
    and c.id::text=(storage.foldername(name))[2]
    and c.created_by=auth.uid()
    and (
      t.assigned_to=auth.uid()
      or t.created_by=auth.uid()
      or public.has_crm_permission('tasks.manage'::text)
      or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
    )
    and (
      t.assigned_to=(select auth.uid())
      or t.created_by=(select auth.uid())
      or public.has_crm_permission('tasks.view_all'::text)
      or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
    )
    and (
      (t.project_id is not null and exists (
        select 1 from public.projects p
        join public.clients cl on cl.id=p.client_id
        where p.id=t.project_id and p.deleted_at is null and cl.deleted_at is null
      ))
      or (t.project_id is null and (
        t.client_id is null
        or exists(select 1 from public.clients cl where cl.id=t.client_id and cl.deleted_at is null)
      ))
    )
 )
);