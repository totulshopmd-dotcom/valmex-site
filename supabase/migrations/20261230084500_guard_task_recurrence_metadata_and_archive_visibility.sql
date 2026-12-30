
alter table public.tasks
  drop constraint if exists tasks_recurrence_index_check,
  add constraint tasks_recurrence_index_check
    check (recurrence_index between 0 and 29),
  drop constraint if exists tasks_recurrence_metadata_consistency_check,
  add constraint tasks_recurrence_metadata_consistency_check
    check (
      (
        recurrence_series_id is null
        and recurrence_index = 0
        and recurrence_rule = '{}'::jsonb
      )
      or
      (
        recurrence_series_id is not null
        and recurrence_index between 0 and 29
        and recurrence_rule->>'frequency' = any(array['daily'::text,'weekly'::text,'monthly'::text])
        and coalesce(recurrence_rule->>'until','') ~ '^\d{4}-\d{2}-\d{2}$'
      )
    );

create or replace function public.guard_task_recurrence_metadata()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  can_manage boolean;
begin
  can_manage :=
    public.current_user_role() = any(array['administrator'::text,'responsabil_santier'::text])
    or public.has_crm_permission('tasks.manage'::text);

  if tg_op = 'UPDATE'
     and (
       new.recurrence_series_id is distinct from old.recurrence_series_id
       or new.recurrence_index is distinct from old.recurrence_index
       or new.recurrence_rule is distinct from old.recurrence_rule
     )
     and not can_manage then
    raise exception 'Doar utilizatorii autorizați pot modifica structura unei serii recurente.';
  end if;

  if new.recurrence_series_id is null then
    if new.recurrence_index <> 0 or new.recurrence_rule <> '{}'::jsonb then
      raise exception 'O sarcină fără serie nu poate avea index sau regulă de repetare.';
    end if;
  else
    if not can_manage then
      raise exception 'Doar utilizatorii autorizați pot crea o serie recurentă.';
    end if;
    if new.recurrence_index < 0 or new.recurrence_index > 29 then
      raise exception 'Seria poate avea maximum 30 de apariții.';
    end if;
    if new.recurrence_rule->>'frequency' not in ('daily','weekly','monthly')
       or coalesce(new.recurrence_rule->>'until','') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Regula de repetare nu este validă.';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_task_recurrence_metadata on public.tasks;
create trigger guard_task_recurrence_metadata
before insert or update of recurrence_series_id, recurrence_index, recurrence_rule
on public.tasks
for each row execute function public.guard_task_recurrence_metadata();

drop policy if exists "Task participants view tasks" on public.tasks;
create policy "Task participants view tasks"
on public.tasks for select to authenticated
using (
  archived_at is null
  and participant_ids @> array[(select auth.uid())]::uuid[]
);
