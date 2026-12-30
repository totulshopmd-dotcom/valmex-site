-- VALMEX CRM: controlled archive for completed tasks.
alter table public.tasks
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references public.profiles(id);

create index if not exists idx_tasks_archived_at
  on public.tasks (archived_at)
  where archived_at is not null;

create or replace function public.guard_task_archival()
returns trigger
language plpgsql
set search_path = 'pg_catalog', 'public'
as $function$
declare
  can_archive boolean;
begin
  can_archive :=
    public.current_user_role() = any(array['administrator'::text,'responsabil_santier'::text])
    or public.has_crm_permission('tasks.manage'::text);

  if tg_op = 'UPDATE'
     and old.archived_at is not null
     and new.status is distinct from old.status
     and new.status <> 'finalizata' then
    new.archived_at := null;
    new.archived_by := null;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.archived_at is not null then
      if not can_archive then
        raise exception 'Nu ai permisiunea de arhivare a sarcinilor.';
      end if;
      if new.status <> 'finalizata' then
        raise exception 'Doar sarcinile finalizate pot fi arhivate.';
      end if;
      new.archived_by := auth.uid();
    end if;
    return new;
  end if;

  if new.archived_at is distinct from old.archived_at
     or new.archived_by is distinct from old.archived_by then
    if not can_archive then
      raise exception 'Nu ai permisiunea de arhivare a sarcinilor.';
    end if;
    if new.archived_at is not null and new.status <> 'finalizata' then
      raise exception 'Doar sarcinile finalizate pot fi arhivate.';
    end if;
    if new.archived_at is null then
      new.archived_by := null;
    else
      new.archived_by := auth.uid();
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_task_archival on public.tasks;
create trigger guard_task_archival
before insert or update of status, archived_at, archived_by
on public.tasks
for each row execute function public.guard_task_archival();

comment on column public.tasks.archived_at is
  'Timestamp when a completed task was archived; null means active.';
comment on column public.tasks.archived_by is
  'Administrator or task manager who archived the completed task.';
