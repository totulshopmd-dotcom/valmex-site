-- VALMEX CRM: extend existing tasks for calendar planning.
-- Additive only: existing tasks, policies, triggers, and audit behavior remain intact.

alter table public.tasks
  add column if not exists activity_type text not null default 'task',
  add column if not exists starts_at timestamptz,
  add column if not exists duration_minutes integer,
  add column if not exists location text,
  add column if not exists checklist jsonb not null default '[]'::jsonb;

alter table public.tasks
  drop constraint if exists tasks_activity_type_check,
  add constraint tasks_activity_type_check
    check (activity_type = any (array[
      'task',
      'client_call',
      'meeting',
      'measurement_visit',
      'offer_preparation',
      'offer_presentation',
      'contract',
      'material_delivery',
      'work_start',
      'work_in_progress',
      'work_acceptance',
      'intervention',
      'warranty_check',
      'other'
    ]::text[])),
  drop constraint if exists tasks_duration_minutes_check,
  add constraint tasks_duration_minutes_check
    check (duration_minutes is null or duration_minutes between 1 and 1440),
  drop constraint if exists tasks_location_length_check,
  add constraint tasks_location_length_check
    check (location is null or char_length(location) <= 500),
  drop constraint if exists tasks_checklist_array_check,
  add constraint tasks_checklist_array_check
    check (jsonb_typeof(checklist) = 'array');

create index if not exists idx_tasks_starts_at
  on public.tasks (starts_at)
  where starts_at is not null;

create index if not exists idx_tasks_due_at
  on public.tasks (due_at)
  where due_at is not null;

create index if not exists idx_tasks_assignee_starts_at
  on public.tasks (assigned_to, starts_at)
  where starts_at is not null;

comment on column public.tasks.activity_type is
  'VALMEX calendar activity category; independent from task status and priority.';
comment on column public.tasks.starts_at is
  'Scheduled start date and time in timestamptz; due_at remains the deadline.';
comment on column public.tasks.duration_minutes is
  'Optional planned duration in minutes, from 1 to 1440.';
comment on column public.tasks.location is
  'Optional visit or work location, maximum 500 characters.';
comment on column public.tasks.checklist is
  'JSON array of task checklist items; row access is protected by tasks RLS.';
