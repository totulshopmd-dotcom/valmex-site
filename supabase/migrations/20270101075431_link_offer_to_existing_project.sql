-- Link an already existing project to the current accepted version of an offer.
-- The project must belong to the same client; this is the controlled path for
-- the supported one-offer-to-many-projects relationship.
begin;

create or replace function public.valmex_link_quotation_project(
  p_quotation_id uuid,
  p_project_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_quote public.quotations%rowtype;
  v_project public.projects%rowtype;
  v_inserted integer := 0;
  v_linked_count integer := 0;
  v_primary_active boolean := false;
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','responsabil_santier')
     or not public.has_crm_permission('quotes.create')
     or not public.has_crm_permission('projects.view') then
    raise exception 'Rolul sau permisiunile contului nu permit asocierea unui proiect la ofertă.'
      using errcode = '42501';
  end if;

  select * into v_quote
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Oferta nu există sau este arhivată.';
  end if;

  if v_quote.is_current is not true then
    raise exception 'Doar versiunea actuală a ofertei poate primi proiecte asociate.';
  end if;

  if v_quote.status <> 'acceptata' then
    raise exception 'Oferta trebuie să fie acceptată înainte de asocierea unui proiect.';
  end if;

  if v_role <> 'administrator' and v_quote.created_by <> v_uid then
    raise exception 'Poți asocia proiecte doar ofertelor create de tine.'
      using errcode = '42501';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
    and client_id = v_quote.client_id
    and deleted_at is null
  for share;

  if not found then
    raise exception 'Proiectul selectat nu este activ sau nu aparține clientului ofertei.';
  end if;

  insert into public.quotation_projects(quotation_id,project_id,created_by)
  values(v_quote.id,v_project.id,v_uid)
  on conflict (quotation_id,project_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_quote.project_id is not null then
    select exists(
      select 1 from public.projects p
      where p.id = v_quote.project_id
        and p.client_id = v_quote.client_id
        and p.deleted_at is null
    ) into v_primary_active;
  end if;

  if not v_primary_active then
    update public.quotations
    set project_id = v_project.id,
        updated_at = now()
    where id = v_quote.id;
  end if;

  select count(*)::integer into v_linked_count
  from public.quotation_projects qp
  join public.projects p on p.id = qp.project_id
  where qp.quotation_id = v_quote.id
    and p.client_id = v_quote.client_id
    and p.deleted_at is null;

  return jsonb_build_object(
    'success',true,
    'already_linked',v_inserted = 0,
    'quotation_id',v_quote.id,
    'project_id',v_project.id,
    'project_code',v_project.project_code,
    'linked_projects',v_linked_count
  );
end;
$function$;

revoke all on function public.valmex_link_quotation_project(uuid,uuid) from public,anon;
grant execute on function public.valmex_link_quotation_project(uuid,uuid) to authenticated;

commit;
