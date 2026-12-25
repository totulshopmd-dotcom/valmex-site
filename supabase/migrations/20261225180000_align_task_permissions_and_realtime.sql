-- Align task management/comment RLS with the CRM manager role and enable comment realtime.
drop policy if exists "Authorized users create tasks" on public.tasks;
create policy "Authorized users create tasks"
on public.tasks for insert to authenticated
with check (
 created_by=auth.uid()
 and (
  public.has_crm_permission('tasks.manage'::text)
  or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
 )
);

drop policy if exists "Authorized users update tasks" on public.tasks;
create policy "Authorized users update tasks"
on public.tasks for update to authenticated
using (
 public.has_crm_permission('tasks.manage'::text)
 or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
 or assigned_to=auth.uid()
)
with check (
 public.has_crm_permission('tasks.manage'::text)
 or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
 or assigned_to=auth.uid()
);

drop policy if exists "Users view comments for visible tasks" on public.task_comments;
create policy "Users view comments for visible tasks"
on public.task_comments for select to authenticated
using (
 exists (
  select 1 from public.tasks t
  where t.id=task_comments.task_id
    and (
  t.assigned_to = (select auth.uid())
  OR t.created_by = (select auth.uid())
  OR public.has_crm_permission('tasks.view_all'::text)
  OR public.current_user_role() = ANY(ARRAY['administrator'::text,'responsabil_santier'::text])
) AND (
  (
    t.project_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = t.project_id
        AND p.deleted_at IS NULL
        AND c.deleted_at IS NULL
    )
  )
  OR (
    t.project_id IS NULL
    AND (
      t.client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = t.client_id AND c.deleted_at IS NULL
      )
    )
  )
)
 )
);

drop policy if exists "Task collaborators add comments" on public.task_comments;
create policy "Task collaborators add comments"
on public.task_comments for insert to authenticated
with check (
 created_by=auth.uid()
 and exists (
  select 1 from public.tasks t
  where t.id=task_comments.task_id
   and (
    t.assigned_to=auth.uid()
    or t.created_by=auth.uid()
    or public.has_crm_permission('tasks.manage'::text)
    or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
   )
   and (
  t.assigned_to = (select auth.uid())
  OR t.created_by = (select auth.uid())
  OR public.has_crm_permission('tasks.view_all'::text)
  OR public.current_user_role() = ANY(ARRAY['administrator'::text,'responsabil_santier'::text])
) AND (
  (
    t.project_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = t.project_id
        AND p.deleted_at IS NULL
        AND c.deleted_at IS NULL
    )
  )
  OR (
    t.project_id IS NULL
    AND (
      t.client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = t.client_id AND c.deleted_at IS NULL
      )
    )
  )
)
 )
);

drop policy if exists "Authors and task managers edit comments" on public.task_comments;
create policy "Authors and task managers edit comments"
on public.task_comments for update to authenticated
using (
 created_by=auth.uid()
 or public.has_crm_permission('tasks.manage'::text)
 or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
)
with check (
 created_by=auth.uid()
 or public.has_crm_permission('tasks.manage'::text)
 or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
);

drop policy if exists "Authors and task managers delete comments" on public.task_comments;
create policy "Authors and task managers delete comments"
on public.task_comments for delete to authenticated
using (
 created_by=auth.uid()
 or public.has_crm_permission('tasks.manage'::text)
 or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
);

drop policy if exists "Users read task comment attachments" on storage.objects;
create policy "Users read task comment attachments"
on storage.objects for select to authenticated
using (
 bucket_id='valmex-task-comments'
 and exists (
  select 1
  from public.task_comments c
  join public.tasks t on t.id=c.task_id
  where t.id::text=(storage.foldername(objects.name))[1]
   and c.id::text=(storage.foldername(objects.name))[2]
   and (
  t.assigned_to = (select auth.uid())
  OR t.created_by = (select auth.uid())
  OR public.has_crm_permission('tasks.view_all'::text)
  OR public.current_user_role() = ANY(ARRAY['administrator'::text,'responsabil_santier'::text])
) AND (
  (
    t.project_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = t.project_id
        AND p.deleted_at IS NULL
        AND c.deleted_at IS NULL
    )
  )
  OR (
    t.project_id IS NULL
    AND (
      t.client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = t.client_id AND c.deleted_at IS NULL
      )
    )
  )
)
 )
);

drop policy if exists "Comment authors delete task attachments" on storage.objects;
create policy "Comment authors delete task attachments"
on storage.objects for delete to authenticated
using (
 bucket_id='valmex-task-comments'
 and exists (
  select 1
  from public.task_comments c
  join public.tasks t on t.id=c.task_id
  where t.id::text=(storage.foldername(objects.name))[1]
   and c.id::text=(storage.foldername(objects.name))[2]
   and (
    c.created_by=auth.uid()
    or public.has_crm_permission('tasks.manage'::text)
    or current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
   )
 )
);

do $$ begin
 if not exists (
  select 1 from pg_publication_tables
  where pubname='supabase_realtime'
    and schemaname='public'
    and tablename='task_comments'
 ) then
  alter publication supabase_realtime add table public.task_comments;
 end if;
end $$;
