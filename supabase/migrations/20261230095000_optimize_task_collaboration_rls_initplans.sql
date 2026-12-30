
-- Optimize task table RLS helper calls so stable permission functions are evaluated once per statement.
drop policy if exists "Managers delete tasks" on public.tasks;
create policy "Managers delete tasks"
on public.tasks for delete to authenticated
using (
  (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
);

drop policy if exists "Authorized users create tasks" on public.tasks;
create policy "Authorized users create tasks"
on public.tasks for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    (select public.has_crm_permission('tasks.manage'::text))
    or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
  )
);

drop policy if exists "Authorized users update tasks" on public.tasks;
create policy "Authorized users update tasks"
on public.tasks for update to authenticated
using (
  (select public.has_crm_permission('tasks.manage'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
  or assigned_to = (select auth.uid())
)
with check (
  (select public.has_crm_permission('tasks.manage'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
  or assigned_to = (select auth.uid())
);

drop policy if exists "Employees view tasks" on public.tasks;
create policy "Employees view tasks"
on public.tasks for select to authenticated
using (
  assigned_to = (select auth.uid())
  or created_by = (select auth.uid())
  or (select public.has_crm_permission('tasks.view_all'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
  or (
    archived_at is null
    and participant_ids @> array[(select auth.uid())]::uuid[]
  )
);

-- Task comments: keep the same authors/managers rules and include participants in the existing policies.
drop policy if exists "Authors and task managers delete comments" on public.task_comments;
create policy "Authors and task managers delete comments"
on public.task_comments for delete to authenticated
using (
  created_by = (select auth.uid())
  or (select public.has_crm_permission('tasks.manage'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
);

drop policy if exists "Authors and task managers edit comments" on public.task_comments;
create policy "Authors and task managers edit comments"
on public.task_comments for update to authenticated
using (
  created_by = (select auth.uid())
  or (select public.has_crm_permission('tasks.manage'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
)
with check (
  created_by = (select auth.uid())
  or (select public.has_crm_permission('tasks.manage'::text))
  or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
);

drop policy if exists "Users view comments for visible tasks" on public.task_comments;
create policy "Users view comments for visible tasks"
on public.task_comments for select to authenticated
using (
  exists (
    select 1
    from public.tasks t
    where t.id = task_comments.task_id
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.view_all'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        (
          t.project_id is not null
          and exists (
            select 1
            from public.projects p
            join public.clients c on c.id = p.client_id
            where p.id = t.project_id
              and p.deleted_at is null
              and c.deleted_at is null
          )
        )
        or (
          t.project_id is null
          and (
            t.client_id is null
            or exists (
              select 1 from public.clients c
              where c.id = t.client_id and c.deleted_at is null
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
  created_by = (select auth.uid())
  and exists (
    select 1
    from public.tasks t
    where t.id = task_comments.task_id
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.manage'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.view_all'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        (
          t.project_id is not null
          and exists (
            select 1
            from public.projects p
            join public.clients c on c.id = p.client_id
            where p.id = t.project_id
              and p.deleted_at is null
              and c.deleted_at is null
          )
        )
        or (
          t.project_id is null
          and (
            t.client_id is null
            or exists (
              select 1 from public.clients c
              where c.id = t.client_id and c.deleted_at is null
            )
          )
        )
      )
  )
);

-- Storage permissions for task attachments use the same optimized checks.
drop policy if exists "Comment authors delete task attachments" on storage.objects;
create policy "Comment authors delete task attachments"
on storage.objects for delete to authenticated
using (
  bucket_id = 'valmex-task-comments'
  and (
    (select public.current_user_role()) = 'administrator'::text
    or exists (
      select 1
      from public.task_comments c
      join public.tasks t on t.id = c.task_id
      where t.id::text = (storage.foldername(name))[1]
        and c.id::text = (storage.foldername(name))[2]
        and (
          c.created_by = (select auth.uid())
          or (select public.has_crm_permission('tasks.manage'::text))
          or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        )
    )
  )
);

drop policy if exists "Users read task comment attachments" on storage.objects;
create policy "Users read task comment attachments"
on storage.objects for select to authenticated
using (
  bucket_id = 'valmex-task-comments'
  and exists (
    select 1
    from public.task_comments c
    join public.tasks t on t.id = c.task_id
    where t.id::text = (storage.foldername(name))[1]
      and c.id::text = (storage.foldername(name))[2]
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.view_all'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        (
          t.project_id is not null
          and exists (
            select 1
            from public.projects p
            join public.clients cl on cl.id = p.client_id
            where p.id = t.project_id
              and p.deleted_at is null
              and cl.deleted_at is null
          )
        )
        or (
          t.project_id is null
          and (
            t.client_id is null
            or exists (
              select 1 from public.clients cl
              where cl.id = t.client_id and cl.deleted_at is null
            )
          )
        )
      )
  )
);

drop policy if exists "Comment authors upload task attachments" on storage.objects;
create policy "Comment authors upload task attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'valmex-task-comments'
  and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
  and exists (
    select 1
    from public.task_comments c
    join public.tasks t on t.id = c.task_id
    where t.id::text = (storage.foldername(name))[1]
      and c.id::text = (storage.foldername(name))[2]
      and c.created_by = (select auth.uid())
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.manage'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        t.assigned_to = (select auth.uid())
        or t.created_by = (select auth.uid())
        or (select public.has_crm_permission('tasks.view_all'::text))
        or (select public.current_user_role()) = any(array['administrator'::text,'responsabil_santier'::text])
        or (
          t.archived_at is null
          and t.participant_ids @> array[(select auth.uid())]::uuid[]
        )
      )
      and (
        (
          t.project_id is not null
          and exists (
            select 1
            from public.projects p
            join public.clients cl on cl.id = p.client_id
            where p.id = t.project_id
              and p.deleted_at is null
              and cl.deleted_at is null
          )
        )
        or (
          t.project_id is null
          and (
            t.client_id is null
            or exists (
              select 1 from public.clients cl
              where cl.id = t.client_id and cl.deleted_at is null
            )
          )
        )
      )
  )
);
