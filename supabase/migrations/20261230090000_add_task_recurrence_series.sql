-- VALMEX CRM: recurring task series.
-- Each occurrence remains a normal task row, so existing RLS, audit and task notifications remain in force.

alter table public.tasks
  add column if not exists recurrence_series_id uuid,
  add column if not exists recurrence_index integer not null default 0,
  add column if not exists recurrence_rule jsonb not null default '{}'::jsonb;

alter table public.tasks
  drop constraint if exists tasks_recurrence_index_check,
  add constraint tasks_recurrence_index_check
    check (recurrence_index >= 0),
  drop constraint if exists tasks_recurrence_rule_object_check,
  add constraint tasks_recurrence_rule_object_check
    check (jsonb_typeof(recurrence_rule) = 'object');

create unique index if not exists idx_tasks_recurrence_series_occurrence
  on public.tasks (recurrence_series_id, recurrence_index)
  where recurrence_series_id is not null;

create index if not exists idx_tasks_recurrence_series
  on public.tasks (recurrence_series_id)
  where recurrence_series_id is not null;

comment on column public.tasks.recurrence_series_id is
  'Shared UUID for all task occurrences belonging to one recurring series.';
comment on column public.tasks.recurrence_index is
  'Zero-based occurrence number inside a recurring task series.';
comment on column public.tasks.recurrence_rule is
  'Recurring schedule definition (frequency and local end date) copied to each occurrence.';
