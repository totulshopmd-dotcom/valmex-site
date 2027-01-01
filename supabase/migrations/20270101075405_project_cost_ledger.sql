-- Add a project-level ledger for non-material direct costs.
-- Material costs remain sourced from actual quantities/prices on project_materials
-- to avoid counting the same materials twice.
begin;

create table if not exists public.project_costs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  cost_date date not null default current_date,
  cost_type text not null check (cost_type = any (array[
    'manopera'::text,
    'transport'::text,
    'subcontractare'::text,
    'utilaj'::text,
    'altele'::text
  ])),
  title text not null check (length(btrim(title)) > 0),
  amount numeric(14,2) not null check (amount > 0),
  supplier text,
  notes text,
  created_by uuid not null references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_costs_project_date_idx
  on public.project_costs(project_id,cost_date desc,created_at desc);

create index if not exists project_costs_created_by_idx
  on public.project_costs(created_by);

do $project_cost_publication$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(
       select 1 from pg_publication_tables
       where pubname='supabase_realtime'
         and schemaname='public'
         and tablename='project_costs'
     ) then
    alter publication supabase_realtime add table public.project_costs;
  end if;
end $project_cost_publication$;

alter table public.project_costs enable row level security;

revoke all on public.project_costs from anon, public;
grant select,insert,update,delete on public.project_costs to authenticated;

drop policy if exists "VALMEX finance users view project costs" on public.project_costs;
create policy "VALMEX finance users view project costs"
on public.project_costs for select to authenticated
using (
  public.current_user_role() = 'administrator'
  or public.has_crm_permission('finance.costs')
  or public.has_crm_permission('finance.profit')
);

drop policy if exists "VALMEX finance users add project costs" on public.project_costs;
create policy "VALMEX finance users add project costs"
on public.project_costs for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    public.current_user_role() = 'administrator'
    or public.has_crm_permission('finance.costs')
  )
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.deleted_at is null
  )
);

drop policy if exists "VALMEX finance users update project costs" on public.project_costs;
create policy "VALMEX finance users update project costs"
on public.project_costs for update to authenticated
using (
  public.current_user_role() = 'administrator'
  or public.has_crm_permission('finance.costs')
)
with check (
  (
    public.current_user_role() = 'administrator'
    or public.has_crm_permission('finance.costs')
  )
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.deleted_at is null
  )
);

drop policy if exists "VALMEX administrators delete project costs" on public.project_costs;
create policy "VALMEX administrators delete project costs"
on public.project_costs for delete to authenticated
using (public.current_user_role() = 'administrator');

create or replace function public.valmex_guard_project_cost_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.id is distinct from old.id then
    raise exception 'Identificatorul unui cost nu poate fi modificat.';
  end if;

  if new.project_id is distinct from old.project_id then
    raise exception 'Un cost nu poate fi mutat la alt proiect.';
  end if;

  if new.created_by is distinct from old.created_by then
    raise exception 'Autorul inițial al costului nu poate fi modificat.';
  end if;

  if new.created_at is distinct from old.created_at then
    raise exception 'Data inițială a înregistrării unui cost nu poate fi modificată.';
  end if;

  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;

drop trigger if exists valmex_guard_project_cost_update on public.project_costs;
create trigger valmex_guard_project_cost_update
before update on public.project_costs
for each row execute function public.valmex_guard_project_cost_update();

drop policy if exists "VALMEX finance users view actual material costs" on public.project_materials;
create policy "VALMEX finance users view actual material costs"
on public.project_materials for select to authenticated
using (
  (
    public.current_user_role() = 'administrator'
    or public.has_crm_permission('finance.costs')
    or public.has_crm_permission('finance.profit')
  )
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.deleted_at is null
  )
);

drop trigger if exists audit_changes on public.project_costs;
create trigger audit_changes
after insert or update or delete on public.project_costs
for each row execute function public.capture_crm_audit();

comment on table public.project_costs is
  'Project-level direct costs excluding materials already recorded in project_materials. Amounts are used for the estimated project margin.';

comment on column public.project_costs.cost_type is
  'manopera, transport, subcontractare, utilaj, altele. Material costs are tracked in project_materials to avoid double counting.';

comment on column public.project_costs.amount is
  'Positive cost amount in MDL.';

commit;
