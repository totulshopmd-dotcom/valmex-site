-- Allow employees explicitly granted tasks.view_all to read the task register.
-- Does not grant task creation, update, or delete. Existing task policies remain unchanged.
drop policy if exists "Employees with tasks.view_all can view all tasks" on public.tasks;
create policy "Employees with tasks.view_all can view all tasks"
on public.tasks
for select
to authenticated
using (public.has_crm_permission('tasks.view_all'::text));
