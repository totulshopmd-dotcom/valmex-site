-- VALMEX task collaboration: comments and private attachments.
create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 5000),
  attachments jsonb not null default '[]'::jsonb,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists task_comments_task_created_idx
  on public.task_comments(task_id,created_at asc);

alter table public.task_comments enable row level security;
grant select,insert,update,delete on public.task_comments to authenticated;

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
       or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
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
 (created_by=auth.uid() or public.has_crm_permission('tasks.manage'::text)
  or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text]))
)
with check (
 (created_by=auth.uid() or public.has_crm_permission('tasks.manage'::text)
  or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text]))
);

drop policy if exists "Authors and task managers delete comments" on public.task_comments;
create policy "Authors and task managers delete comments"
on public.task_comments for delete to authenticated
using (
 created_by=auth.uid()
 or public.has_crm_permission('tasks.manage'::text)
 or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('valmex-task-comments','valmex-task-comments',false,10485760,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update
set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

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
      or public.current_user_role()=any(array['administrator'::text,'responsabil_santier'::text])
    )
 )
);
