-- Link CRM tasks directly to offers, including offers without a project.
alter table public.tasks
  add column if not exists quotation_id uuid
  references public.quotations(id) on delete set null;

create index if not exists idx_tasks_quotation_active
  on public.tasks (quotation_id, due_at)
  where quotation_id is not null and archived_at is null;

comment on column public.tasks.quotation_id is
  'Optional offer association. Allows tasks to exist on a quotation before a project is created.';
