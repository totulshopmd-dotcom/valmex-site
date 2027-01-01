-- Repair the VALMEX offer/project workflow without rebuilding the existing CRM.
-- This migration mirrors the fixes needed by the active production schema.
begin;

alter table public.quotation_projects enable row level security;

drop policy if exists quotation_projects_manage_crm on public.quotation_projects;
drop policy if exists quotation_projects_read_crm on public.quotation_projects;
drop policy if exists quotation_projects_insert_current_offer on public.quotation_projects;
create policy quotation_projects_read_crm
on public.quotation_projects for select to authenticated
using (
  public.has_crm_permission('quotes.view')
  or public.has_crm_permission('quotes.create')
  or public.has_crm_permission('projects.view')
);
create policy quotation_projects_insert_current_offer
on public.quotation_projects for insert to authenticated
with check (
  public.has_crm_permission('quotes.create')
  and public.has_crm_permission('projects.view')
  and created_by = (select auth.uid())
  and exists (
    select 1 from public.quotations q
    where q.id = quotation_id
      and q.deleted_at is null
      and q.is_current is true
      and (q.created_by = (select auth.uid()) or public.current_user_role() = 'administrator')
  )
  and exists (
    select 1
    from public.projects p
    join public.quotations q on q.id = quotation_id
    where p.id = project_id
      and p.client_id = q.client_id
      and p.deleted_at is null
  )
);
revoke update, delete on public.quotation_projects from authenticated;

drop policy if exists "VALMEX finance users view project costs" on public.project_costs;
create policy "VALMEX finance users view project costs"
on public.project_costs for select to authenticated
using (
  public.current_user_role() = 'administrator'
  or (
    public.has_crm_permission('projects.view')
    and (
      public.has_crm_permission('finance.costs')
      or public.has_crm_permission('finance.profit')
    )
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.deleted_at is null
    )
  )
);

drop policy if exists "VALMEX finance users add project costs" on public.project_costs;
create policy "VALMEX finance users add project costs"
on public.project_costs for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.has_crm_permission('projects.view')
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
  or (
    public.has_crm_permission('projects.view')
    and public.has_crm_permission('finance.costs')
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.deleted_at is null
    )
  )
)
with check (
  (
    public.current_user_role() = 'administrator'
    or (
      public.has_crm_permission('projects.view')
      and public.has_crm_permission('finance.costs')
    )
  )
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.deleted_at is null
  )
);

drop policy if exists "VALMEX finance users view actual material costs" on public.project_materials;
create policy "VALMEX finance users view actual material costs"
on public.project_materials for select to authenticated
using (
  public.current_user_role() = 'administrator'
  or (
    public.has_crm_permission('projects.view')
    and (
      public.has_crm_permission('finance.costs')
      or public.has_crm_permission('finance.profit')
    )
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.deleted_at is null
    )
  )
);

create or replace function public.valmex_create_manual_offer(
  p_client jsonb,
  p_project jsonb,
  p_quotation jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_phone text;
  v_client_id uuid;
  v_existing_client_id uuid;
  v_existing_project_id uuid;
  v_force_new boolean := false;
  v_create_project boolean := true;
  v_project_id uuid;
  v_quotation_id uuid;
  v_client_code text;
  v_project_code text;
  v_quotation_code text;
  v_next bigint;
  v_count integer;
  v_item jsonb;
  v_client_created boolean := false;
begin
  if v_uid is null then raise exception 'Utilizator neautentificat.'; end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid and p.active = true;

  if v_role is null or v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee') then
    raise exception 'Rolul contului nu permite crearea ofertelor.';
  end if;

  if not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea quotes.create.';
  end if;

  if not public.has_crm_permission('quotes.pdf_client') then
    raise exception 'Nu ai permisiunea quotes.pdf_client pentru generarea și arhivarea ofertei PDF.';
  end if;

  if jsonb_typeof(coalesce(p_items,'null')) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 100 then
    raise exception 'Oferta trebuie să conțină între 1 și 100 de poziții.';
  end if;

  if pg_catalog.octet_length(coalesce(p_client,'{}')::text)
     + pg_catalog.octet_length(coalesce(p_project,'{}')::text)
     + pg_catalog.octet_length(coalesce(p_quotation,'{}')::text)
     + pg_catalog.octet_length(p_items::text) > 1048576 then
    raise exception 'Datele ofertei depășesc limita permisă.';
  end if;

  v_phone := pg_catalog.regexp_replace(coalesce(p_client->>'phone',''),'[^0-9]','','g');
  if pg_catalog.length(v_phone) < 8 then raise exception 'Numărul de telefon nu este valid.'; end if;

  if pg_catalog.btrim(coalesce(p_client->>'first_name','')) = ''
     or pg_catalog.btrim(coalesce(p_client->>'last_name','')) = '' then
    raise exception 'Numele și prenumele clientului sunt obligatorii.';
  end if;

  if pg_catalog.btrim(coalesce(p_quotation->>'title','')) = '' then
    raise exception 'Titlul ofertei este obligatoriu.';
  end if;

  v_existing_client_id := nullif(p_client->>'existing_client_id','')::uuid;
  v_force_new := coalesce(nullif(p_client->>'force_create_new','')::boolean,false);
  v_create_project := coalesce(nullif(p_project->>'create_project','')::boolean,true);
  v_existing_project_id := nullif(p_project->>'existing_project_id','')::uuid;
  if v_existing_project_id is not null and v_create_project then
    raise exception 'Selectează fie un proiect existent, fie crearea unui proiect nou, nu ambele.';
  end if;

  if v_existing_client_id is not null then
    select c.id into v_client_id
    from public.clients c
    where c.id = v_existing_client_id and c.deleted_at is null
    for update;

    if not found then
      raise exception 'Clientul selectat nu mai este activ. Reîncarcă și verifică din nou.';
    end if;
  elsif not v_force_new then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone,0));

    select count(*) into v_count
    from public.clients c
    where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8) = pg_catalog.right(v_phone,8)
      and c.deleted_at is null;

    if v_count > 1 then
      raise exception 'Există mai mulți clienți activi cu acest număr. Selectează fișa corectă.';
    end if;

    select c.id into v_client_id
    from public.clients c
    where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8) = pg_catalog.right(v_phone,8)
      and c.deleted_at is null
    order by c.created_at asc
    limit 1;

    if v_client_id is null and exists (
      select 1 from public.clients c
      where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8) = pg_catalog.right(v_phone,8)
        and c.deleted_at is not null
    ) then
      raise exception 'Există un client arhivat cu acest număr. Restaurează fișa din Coș sau verifică înainte de a crea alta.';
    end if;
  end if;

  if v_client_id is not null and not public.has_crm_permission('clients.view') then
    raise exception 'Nu ai permisiunea de a utiliza fișa clientului selectat.' using errcode = '42501';
  end if;

  if v_client_id is null then
    if not public.has_crm_permission('clients.create') then
      raise exception 'Nu ai permisiunea de a crea fișe de client.' using errcode = '42501';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-client-code',0));

    select coalesce(max(substring(client_code from '([0-9]+)$')::bigint),0)+1
    into v_next
    from public.clients
    where client_code ~ '^VMX-C-[0-9]+$';

    v_client_code := 'VMX-C-' || lpad(v_next::text,4,'0');

    insert into public.clients(
      client_code,first_name,last_name,phone,email,locality,address,work_type,source,created_by,assigned_to
    )
    values(
      v_client_code,
      pg_catalog.btrim(p_client->>'first_name'),
      pg_catalog.btrim(p_client->>'last_name'),
      p_client->>'phone',
      nullif(p_client->>'email',''),
      nullif(p_client->>'locality',''),
      nullif(p_client->>'address',''),
      nullif(p_client->>'work_type',''),
      'Ofertă manuală',
      v_uid,
      null
    )
    returning id into v_client_id;

    v_client_created := true;
  else
    -- Existing client records are reference data here. Do not overwrite
    -- contact or work details supplied while preparing a new quotation.
    null;
  end if;

  -- A quotation may reuse an existing project, create a new one, or remain
  -- standalone. Project assignment is explicit and independent of the offer.
  if v_create_project then
    if not public.has_crm_permission('projects.create') then
      raise exception 'Nu ai permisiunea projects.create pentru a crea un proiect.' using errcode = '42501';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-project-code',0));

    select coalesce(max(substring(project_code from '([0-9]+)$')::bigint),0)+1
    into v_next
    from public.projects
    where project_code ~ '^VMX-P-[0-9]+$';

    v_project_code := 'VMX-P-' || lpad(v_next::text,4,'0');

    insert into public.projects(
      project_code,client_id,title,work_type,address,manager_id,created_by,source_origin
    )
    values(
      v_project_code,
      v_client_id,
      coalesce(nullif(p_project->>'title',''),p_quotation->>'title'),
      coalesce(nullif(p_project->>'work_type',''),nullif(p_client->>'work_type',''),'acoperis'),
      coalesce(nullif(p_project->>'address',''),nullif(p_client->>'address',''),nullif(p_client->>'locality','')),
      null,
      v_uid,
      'manual_quotation'
    )
    returning id into v_project_id;
    select project_code into v_project_code from public.projects where id = v_project_id;
  elsif v_existing_project_id is not null then
    if not public.has_crm_permission('projects.view') then
      raise exception 'Nu ai permisiunea projects.view pentru a asocia un proiect existent.' using errcode = '42501';
    end if;
    select p.id,p.project_code
    into v_project_id,v_project_code
    from public.projects p
    where p.id = v_existing_project_id
      and p.client_id = v_client_id
      and p.deleted_at is null
    for share;
    if not found then
      raise exception 'Proiectul selectat nu este activ sau nu aparține clientului ofertei.';
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-quotation-code',0));

  select coalesce(max(substring(quotation_code from '([0-9]+)$')::bigint),0)+1
  into v_next
  from public.quotations
  where quotation_code ~ '^VMX-O-[0-9]+$';

  v_quotation_code := 'VMX-O-' || lpad(v_next::text,4,'0');

  insert into public.quotations(
    quotation_code,version,client_id,project_id,title,status,issue_date,valid_until,
    discount_percent,notes,terms,created_by,is_current,payment_schedule
  )
  values(
    v_quotation_code,1,v_client_id,v_project_id,
    pg_catalog.btrim(p_quotation->>'title'),
    'ciorna',current_date,
    nullif(p_quotation->>'valid_until','')::date,
    coalesce(nullif(p_quotation->>'discount_percent','')::numeric,0),
    nullif(p_quotation->>'notes',''),
    nullif(p_quotation->>'terms',''),
    v_uid,true,
    coalesce(p_quotation->'payment_schedule','[]'::jsonb)
  )
  returning id into v_quotation_id;

  if v_project_id is not null then
    insert into public.quotation_projects(quotation_id,project_id,created_by)
    values(v_quotation_id,v_project_id,v_uid)
    on conflict (quotation_id,project_id) do nothing;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if pg_catalog.btrim(coalesce(v_item->>'name','')) = '' then
      raise exception 'Există o poziție fără denumire.';
    end if;
    if coalesce(nullif(v_item->>'quantity','')::numeric,0) <= 0 then
      raise exception 'Cantitatea trebuie să fie mai mare decât zero.';
    end if;
    if coalesce(nullif(v_item->>'unit_price','')::numeric,0) < 0 then
      raise exception 'Prețul unitar nu poate fi negativ.';
    end if;

    insert into public.quotation_items(
      quotation_id,item_type,name,description,quantity,unit,unit_price,discount_percent,position
    )
    values(
      v_quotation_id,
      coalesce(nullif(v_item->>'item_type',''),'lucrare'),
      pg_catalog.btrim(v_item->>'name'),
      nullif(v_item->>'description',''),
      (v_item->>'quantity')::numeric,
      coalesce(nullif(v_item->>'unit',''),'buc'),
      (v_item->>'unit_price')::numeric,
      coalesce(nullif(v_item->>'discount_percent','')::numeric,0),
      coalesce(nullif(v_item->>'position','')::integer,0)
    );
  end loop;

  return jsonb_build_object(
    'success',true,
    'client_id',v_client_id,
    'created_client',v_client_created,
    'project_id',v_project_id,
    'quotation_id',v_quotation_id,
    'client_code',(select client_code from public.clients where id=v_client_id),
    'project_code',v_project_code,
    'quotation_code',v_quotation_code,
    'created_by',v_uid
  );
end;
$function$;

create or replace function public.valmex_convert_quotation_to_project(p_quotation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_q public.quotations%rowtype;
  v_p public.projects%rowtype;
  v_next bigint;
  v_code text;
  v_address text;
  v_client_work_type text;
  v_measurement_id uuid;
  v_measurement_count integer := 0;
  v_measurement_work_type text;
  v_document_count integer := 0;
begin
  if v_uid is null then raise exception 'Utilizator neautentificat'; end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','responsabil_santier') then
    raise exception 'Rolul contului nu permite transformarea ofertei în proiect';
  end if;

  if not public.has_crm_permission('quotes.create')
     or not public.has_crm_permission('projects.view') then
    raise exception 'Lipsesc permisiunile de acces la oferte sau proiecte';
  end if;

  select * into v_q
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then raise exception 'Oferta nu a fost găsită sau este arhivată'; end if;

  if v_q.is_current is not true then
    raise exception 'Doar versiunea actuală a ofertei poate fi transformată în proiect.';
  end if;
  if v_q.status <> 'acceptata' then
    raise exception 'Oferta trebuie să fie acceptată înainte de crearea sau conversia în proiect.';
  end if;

  if v_q.project_id is not null then
    -- A primary project may have been archived while the commercial offer
    -- remained active. Reuse it only while it is still an active project.
    select * into v_p
    from public.projects
    where id = v_q.project_id and deleted_at is null;

    if found then
      insert into public.quotation_projects(quotation_id,project_id,created_by)
      values(v_q.id,v_p.id,v_uid)
      on conflict (quotation_id,project_id) do nothing;

      return jsonb_build_object(
        'success',true,'already_linked',true,
        'project_id',v_p.id,'project_code',v_p.project_code,'quotation_id',v_q.id
      );
    end if;
  end if;

  -- If an offer was linked through quotation_projects only, reuse the first
  -- active project instead of creating a duplicate.
  select p.* into v_p
  from public.quotation_projects qp
  join public.projects p on p.id = qp.project_id
  where qp.quotation_id = v_q.id
    and p.client_id = v_q.client_id
    and p.deleted_at is null
  order by qp.created_at asc
  limit 1;

  if found then
    update public.quotations set project_id = v_p.id where id = v_q.id;
    return jsonb_build_object(
      'success',true,'already_linked',true,
      'project_id',v_p.id,'project_code',v_p.project_code,'quotation_id',v_q.id
    );
  end if;

  if v_q.client_id is null then raise exception 'Oferta nu are client asociat'; end if;

  select coalesce(nullif(address,''),nullif(locality,'')),work_type
  into v_address,v_client_work_type
  from public.clients
  where id = v_q.client_id and deleted_at is null;

  if not found then raise exception 'Clientul ofertei nu este disponibil'; end if;

  select count(*),min(id::text)::uuid
  into v_measurement_count,v_measurement_id
  from public.measurements
  where client_id = v_q.client_id and project_id is null;

  if v_measurement_count = 1 then
    select work_type into v_measurement_work_type
    from public.measurements where id = v_measurement_id;
  end if;

  if not public.has_crm_permission('projects.create') then
    raise exception 'Nu ai permisiunea projects.create pentru a transforma oferta în proiect.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-project-code',0));

  select coalesce(max(substring(project_code from '([0-9]+)$')::bigint),0)+1
  into v_next
  from public.projects
  where project_code ~ '^VMX-P-[0-9]+$';

  v_code := 'VMX-P-' || lpad(v_next::text,4,'0');

  insert into public.projects(
    project_code,client_id,title,work_type,address,manager_id,created_by,source_origin
  )
  values(
    v_code,
    v_q.client_id,
    coalesce(nullif(v_q.title,''),'Lucrare VALMEX'),
    coalesce(nullif(v_measurement_work_type,''),nullif(v_client_work_type,''),'acoperis'),
    v_address,
    null,
    v_uid,
    'quotation_conversion'
  )
  returning * into v_p;

  update public.quotations set project_id = v_p.id where id = v_q.id;

  insert into public.quotation_projects(quotation_id,project_id,created_by)
  values(v_q.id,v_p.id,v_uid)
  on conflict (quotation_id,project_id) do nothing;

  if v_measurement_count = 1 then
    update public.measurements set project_id = v_p.id where id = v_measurement_id;
  end if;

  update public.documents
  set project_id = v_p.id
  where client_id = v_q.client_id
    and project_id is null
    and (
      metadata->>'quotation_id' = v_q.id::text
      or metadata->>'quotation_code' = v_q.quotation_code
      or file_name = v_q.quotation_code || '-oferta-client.pdf'
      or storage_path like '%/' || v_q.quotation_code || '/%'
      or storage_path like '%/' || v_q.quotation_code || '-%'
    );

  get diagnostics v_document_count = row_count;

  return jsonb_build_object(
    'success',true,'already_linked',false,
    'project_id',v_p.id,'project_code',v_p.project_code,
    'quotation_id',v_q.id,
    'measurements_attached',case when v_measurement_count = 1 then 1 else 0 end,
    'unlinked_measurements',case when v_measurement_count > 1 then v_measurement_count else 0 end,
    'documents_attached',v_document_count
  );
end;
$function$;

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

  if v_quote.status not in ('ciorna','trimisa','transmisa','acceptata') then
    raise exception 'Proiectele pot fi asociate numai ofertelor active, care nu au fost refuzate sau expirate.';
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

create or replace function public.valmex_create_quotation_revision(
  p_quotation_id uuid,
  p_header jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_old public.quotations%rowtype;
  v_new public.quotations%rowtype;
  v_item jsonb;
  v_next_version integer;
  v_primary_project_id uuid;
  v_item_count integer := 0;
  v_total numeric(14,2) := 0;
  v_schedule_total numeric(14,2) := 0;
  v_schedule_rows integer := 0;
  v_discount numeric(7,3);
  v_line_total numeric(14,2);
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee')
     or not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea quotes.create.' using errcode = '42501';
  end if;

  select * into v_old
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Oferta nu există sau este arhivată.';
  end if;

  if v_role <> 'administrator' and v_old.created_by <> v_uid then
    raise exception 'Poți crea o versiune nouă doar pentru ofertele proprii.' using errcode = '42501';
  end if;

  if not v_old.is_current then
    raise exception 'Doar versiunea actuală poate fi editată. Versiunile istorice sunt păstrate pentru consultare.';
  end if;

  if v_old.status = 'refuzata' then
    raise exception 'O ofertă refuzată nu poate fi editată. Creează o ofertă nouă.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_old.client_id::text || ':' || v_old.quotation_code,0)
  );

  if jsonb_typeof(coalesce(p_header,'null')) <> 'object' then
    raise exception 'Datele ofertei sunt invalide.';
  end if;

  if jsonb_typeof(coalesce(p_items,'null')) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 100 then
    raise exception 'Oferta trebuie să conțină între 1 și 100 de poziții.';
  end if;

  if pg_catalog.octet_length(coalesce(p_header,'{}')::text)
     + pg_catalog.octet_length(p_items::text) > 1048576 then
    raise exception 'Datele versiunii ofertei depășesc limita permisă.';
  end if;

  if pg_catalog.btrim(coalesce(p_header->>'title','')) = '' then
    raise exception 'Titlul ofertei este obligatoriu.';
  end if;

  v_discount := coalesce(nullif(p_header->>'discount_percent','')::numeric,v_old.discount_percent);
  if v_discount < 0 or v_discount > 100 then
    raise exception 'Reducerea totală trebuie să fie între 0 și 100%%.';
  end if;

  if jsonb_typeof(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) <> 'array' then
    raise exception 'Graficul de plată trebuie să fie o listă de tranșe.';
  end if;

  -- Resolve a currently active primary project, while retaining every
  -- historical project relation in quotation_projects below.
  select p.id into v_primary_project_id
  from public.projects p
  where p.id = v_old.project_id
    and p.client_id = v_old.client_id
    and p.deleted_at is null;

  if v_primary_project_id is null then
    select p.id into v_primary_project_id
    from public.quotation_projects qp
    join public.projects p on p.id = qp.project_id
    join public.quotations chain_q on chain_q.id = qp.quotation_id
    where chain_q.client_id = v_old.client_id
      and chain_q.quotation_code = v_old.quotation_code
      and p.client_id = v_old.client_id
      and p.deleted_at is null
    order by qp.created_at asc
    limit 1;
  end if;

  select coalesce(max(version),0)+1
  into v_next_version
  from public.quotations
  where client_id = v_old.client_id
    and quotation_code = v_old.quotation_code;

  -- A version chain has only one current row.
  update public.quotations
  set is_current = false,
      updated_at = now()
  where client_id = v_old.client_id
    and quotation_code = v_old.quotation_code
    and deleted_at is null
    and is_current = true;

  insert into public.quotations(
    quotation_code,version,client_id,project_id,title,status,issue_date,
    valid_until,discount_percent,notes,terms,created_by,is_current,payment_schedule
  )
  values(
    v_old.quotation_code,
    v_next_version,
    v_old.client_id,
    v_primary_project_id,
    pg_catalog.btrim(p_header->>'title'),
    'ciorna',
    current_date,
    nullif(p_header->>'valid_until','')::date,
    v_discount,
    nullif(p_header->>'notes',''),
    nullif(p_header->>'terms',''),
    v_uid,
    true,
    coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)
  )
  returning * into v_new;

  -- Keep every direct and secondary project relation from the full version
  -- chain; do not duplicate an existing relationship.
  insert into public.quotation_projects(quotation_id,project_id,created_by)
  select v_new.id,links.project_id,v_uid
  from (
    select q.project_id
    from public.quotations q
    where q.client_id = v_old.client_id
      and q.quotation_code = v_old.quotation_code
      and q.project_id is not null
    union
    select qp.project_id
    from public.quotation_projects qp
    join public.quotations q on q.id = qp.quotation_id
    where q.client_id = v_old.client_id
      and q.quotation_code = v_old.quotation_code
  ) links
  join public.projects p on p.id = links.project_id
  where p.client_id = v_old.client_id
    and p.deleted_at is null
  on conflict (quotation_id,project_id) do nothing;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_item_count := v_item_count + 1;

    if pg_catalog.btrim(coalesce(v_item->>'name','')) = '' then
      raise exception 'Există o poziție fără denumire.';
    end if;

    if coalesce(nullif(v_item->>'quantity','')::numeric,0) <= 0 then
      raise exception 'Cantitatea trebuie să fie mai mare decât zero.';
    end if;

    if coalesce(nullif(v_item->>'unit_price','')::numeric,0) < 0 then
      raise exception 'Prețul unitar nu poate fi negativ.';
    end if;

    if coalesce(nullif(v_item->>'discount_percent','')::numeric,0) < 0
       or coalesce(nullif(v_item->>'discount_percent','')::numeric,0) > 100 then
      raise exception 'Reducerea unei poziții trebuie să fie între 0 și 100%%.';
    end if;

    if coalesce(nullif(v_item->>'direction','')::smallint,1) not in (-1,1) then
      raise exception 'Sensul unei poziții trebuie să fie adunare sau scădere.';
    end if;

    v_line_total := round(
      (v_item->>'quantity')::numeric
      * (v_item->>'unit_price')::numeric
      * (1 - coalesce(nullif(v_item->>'discount_percent','')::numeric,0) / 100)
      * coalesce(nullif(v_item->>'direction','')::smallint,1),
      2
    );
    v_total := v_total + v_line_total;

    insert into public.quotation_items(
      quotation_id,item_type,name,description,quantity,unit,unit_price,
      discount_percent,direction,position
    )
    values(
      v_new.id,
      coalesce(nullif(v_item->>'item_type',''),'lucrare'),
      pg_catalog.btrim(v_item->>'name'),
      nullif(v_item->>'description',''),
      (v_item->>'quantity')::numeric,
      coalesce(nullif(v_item->>'unit',''),'buc'),
      (v_item->>'unit_price')::numeric,
      coalesce(nullif(v_item->>'discount_percent','')::numeric,0),
      coalesce(nullif(v_item->>'direction','')::smallint,1),
      coalesce(nullif(v_item->>'position','')::integer,v_item_count)
    );
  end loop;

  v_total := round(v_total * (1 - v_discount/100),2);

  if v_total < 0 then
    raise exception 'Valoarea totală a ofertei nu poate fi negativă.';
  end if;

  if jsonb_array_length(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) > 0 then
    select
      coalesce(sum((schedule_row.value->>'amount')::numeric),0),
      count(*)::integer
    into v_schedule_total,v_schedule_rows
    from jsonb_array_elements(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) as schedule_row(value)
    where coalesce(schedule_row.value->>'type','') <> 'valmex_manual_installments'
      and schedule_row.value ? 'amount';

    if exists (
      select 1
      from jsonb_array_elements(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) as schedule_row(value)
      where coalesce(schedule_row.value->>'type','') <> 'valmex_manual_installments'
        and (
          jsonb_typeof(schedule_row.value) <> 'object'
          or not (schedule_row.value ? 'amount')
          or nullif(schedule_row.value->>'amount','') is null
          or (schedule_row.value->>'amount')::numeric <= 0
          or pg_catalog.btrim(coalesce(schedule_row.value->>'label','')) = ''
        )
    ) then
      raise exception 'Completează corect denumirea și suma fiecărei tranșe.';
    end if;

    -- Calculator LIVE financing metadata is preserved as a separate schedule
    -- object; it is not a standard installment row and has no "amount".
    if v_schedule_rows > 0 and abs(v_total-v_schedule_total) > 0.01 then
      raise exception 'Totalul tranșelor trebuie să coincidă cu valoarea ofertei după reducere.';
    end if;
  end if;

  return jsonb_build_object(
    'success',true,
    'quotation_id',v_new.id,
    'quotation_code',v_new.quotation_code,
    'version',v_new.version,
    'previous_quotation_id',v_old.id,
    'items_count',v_item_count,
    'total',v_total,
    'project_id',v_new.project_id
  );
end;
$function$;


-- Keep sending evidence independent from the commercial decision.
-- Confirming that a PDF was sent must not turn an accepted quotation back
-- into the "transmisa" state.
create or replace function public.valmex_confirm_quotation_transmission(
  p_quotation_id uuid,
  p_channel text,
  p_notes text default null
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
  v_transmission_id uuid;
  v_sent_at timestamptz := now();
  v_status_after text;
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee')
     or not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea de a confirma expedierea ofertelor.' using errcode = '42501';
  end if;

  if p_channel is null or p_channel not in ('whatsapp','viber','email','phone','manual','other') then
    raise exception 'Selectează un canal valid de transmitere.';
  end if;

  select * into v_quote
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Oferta nu există sau este arhivată.';
  end if;

  if not v_quote.is_current then
    raise exception 'Nu poți confirma transmiterea unei versiuni istorice.';
  end if;

  if v_role <> 'administrator' and v_quote.created_by <> v_uid then
    raise exception 'Poți confirma expedierea doar pentru ofertele create de tine.';
  end if;

  if v_quote.status not in ('ciorna','trimisa','transmisa','acceptata') then
    raise exception 'Expedierea poate fi confirmată doar pentru o ofertă activă, neexpirată și nerespinsă.';
  end if;

  -- Draft/legacy-sent states advance to transmitted. An accepted quotation
  -- keeps its commercial status when the PDF is sent later.
  if v_quote.status in ('ciorna','trimisa') then
    update public.quotations
    set status = 'transmisa',
        updated_at = v_sent_at
    where id = v_quote.id;
    v_status_after := 'transmisa';
  else
    v_status_after := v_quote.status;
  end if;

  insert into public.quotation_transmissions(
    quotation_id,channel,status,recipient,notes,sent_at,created_by
  )
  select
    v_quote.id,
    p_channel,
    'sent_confirmed',
    nullif(c.phone,''),
    nullif(pg_catalog.btrim(coalesce(p_notes,'')),''),
    v_sent_at,
    v_uid
  from public.clients c
  where c.id = v_quote.client_id
  returning id into v_transmission_id;

  if v_transmission_id is null then
    raise exception 'Nu am putut înregistra expedierea ofertei.';
  end if;

  return jsonb_build_object(
    'success',true,
    'quotation_id',v_quote.id,
    'status',v_status_after,
    'transmission_id',v_transmission_id,
    'channel',p_channel,
    'sent_at',v_sent_at
  );
end;
$function$;

revoke all on function public.valmex_confirm_quotation_transmission(uuid,text,text) from public,anon;
grant execute on function public.valmex_confirm_quotation_transmission(uuid,text,text) to authenticated;

-- Protect project execution stage at database level. This covers both the
-- project board and any other authenticated client that updates projects.status.
-- Projects with no active offer relation remain independent and may proceed.
create or replace function public.valmex_guard_project_start_requires_accepted_offer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_has_active_offer boolean;
  v_has_accepted_offer boolean;
begin
  if tg_op <> 'UPDATE' or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status <> 'in_lucru' then
    return new;
  end if;

  select exists (
    select 1
    from public.quotations q
    where q.deleted_at is null
      and q.is_current is true
      and (
        q.project_id = new.id
        or exists (
          select 1
          from public.quotation_projects qp
          where qp.quotation_id = q.id
            and qp.project_id = new.id
        )
      )
  ) into v_has_active_offer;

  -- A manually created project without a quotation keeps its independent flow.
  if not v_has_active_offer then
    return new;
  end if;

  select exists (
    select 1
    from public.quotations q
    where q.deleted_at is null
      and q.is_current is true
      and q.status = 'acceptata'
      and (
        q.project_id = new.id
        or exists (
          select 1
          from public.quotation_projects qp
          where qp.quotation_id = q.id
            and qp.project_id = new.id
        )
      )
  ) into v_has_accepted_offer;

  if not v_has_accepted_offer then
    raise exception 'Lucrările nu pot începe. Acceptă mai întâi cel puțin o ofertă actuală asociată acestui proiect.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

drop trigger if exists valmex_project_start_requires_accepted_offer on public.projects;
create trigger valmex_project_start_requires_accepted_offer
before update of status on public.projects
for each row
execute function public.valmex_guard_project_start_requires_accepted_offer();

comment on function public.valmex_guard_project_start_requires_accepted_offer() is
  'Blocks moving a project into in_lucru when it is linked to active quotations but none is currently accepted; standalone projects remain independent.';

commit;
