
drop policy if exists "Task participants view tasks" on public.tasks;
drop policy if exists "Employees view tasks" on public.tasks;

create policy "Employees view tasks"
on public.tasks for select to authenticated
using (
  assigned_to = (select auth.uid())
  or created_by = (select auth.uid())
  or current_user_role() = any(array['administrator'::text,'responsabil_santier'::text])
  or (
    archived_at is null
    and participant_ids @> array[(select auth.uid())]::uuid[]
  )
);
