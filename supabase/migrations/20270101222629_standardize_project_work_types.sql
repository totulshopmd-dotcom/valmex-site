-- Standard work-type identifiers drive the photo stage and zone selectors.
-- Existing project values are normalized without guessing missing values.

create or replace function public.normalize_valmex_project_work_type(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v text := lower(btrim(coalesce(p_value, '')));
begin
  if v = '' then return null; end if;
  if v in ('acoperisuri','fatade_decorative','fatade_amk','pavaje','garduri_porti','renovari','altele') then
    return v;
  end if;

  if v like '%amk%' then return 'fatade_amk'; end if;
  if v like '%acoperis%' or v like '%acoperiș%' or v like '%tigla%' or v like '%țigl%' then
    return 'acoperisuri';
  end if;
  if v like '%fatada%' or v like '%fațad%' or v like '%tencuial%' then
    return 'fatade_decorative';
  end if;
  if v like '%pavaj%' or v like '%paviment%' then return 'pavaje'; end if;
  if v like '%gard%' or v like '%poarta%' or v like '%poartă%' then return 'garduri_porti'; end if;
  if v like '%renov%' or v like '%reparat%' then return 'renovari'; end if;

  return 'altele';
end;
$function$;

create or replace function public.normalize_project_work_type_trigger()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.work_type := public.normalize_valmex_project_work_type(new.work_type);
  return new;
end;
$function$;

drop trigger if exists normalize_project_work_type on public.projects;
create trigger normalize_project_work_type
before insert or update of work_type
on public.projects
for each row
execute function public.normalize_project_work_type_trigger();

update public.projects
set work_type = public.normalize_valmex_project_work_type(work_type)
where work_type is not null
  and work_type is distinct from public.normalize_valmex_project_work_type(work_type);
