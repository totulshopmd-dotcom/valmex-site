-- Align employee permission allowlist with the current CRM Angajați UI.
-- Atomic replacement remains restricted to active administrators and employee targets.
create or replace function public.admin_replace_employee_permissions(p_employee_id uuid, p_permission_keys text[])
returns void
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_uid uuid;
  v_role text;
  v_keys text[];
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode='42501';
  end if;

  select role into v_role
  from public.profiles
  where id=v_uid and active=true;

  if v_role is distinct from 'administrator' then
    raise exception 'Acces permis doar administratorului activ.' using errcode='42501';
  end if;

  if p_employee_id is null or p_employee_id=v_uid then
    raise exception 'Angajat invalid.';
  end if;

  if not exists(select 1 from public.profiles where id=p_employee_id and role='employee') then
    raise exception 'Angajatul nu a fost găsit.';
  end if;

  v_keys := coalesce(p_permission_keys,'{}');

  if exists (
    select 1 from unnest(v_keys) k
    where k is null or k not in (
      'calculator.access','chat.access',
      'clients.view','clients.create','clients.edit','clients.delete',
      'documents.view','documents.manage',
      'finance.prices','finance.costs','finance.revenue','finance.profit','finance.commissions','finance.reports',
      'materials.view','materials.manage','notifications.manage',
      'projects.view','projects.create','projects.edit',
      'quotes.create','quotes.edit','quotes.internal_costs','quotes.internal_profit','quotes.pdf_client','quotes.pdf_internal',
      'tasks.view_all','tasks.manage','warranty.view','interventions.manage'
    )
  ) then
    raise exception 'Permisiune invalidă.';
  end if;

  delete from public.employee_permissions where employee_id=p_employee_id;

  insert into public.employee_permissions(employee_id,permission_key,granted,updated_by)
  select p_employee_id,k,true,v_uid
  from (select distinct unnest(v_keys) k) s;
end;
$function$;
