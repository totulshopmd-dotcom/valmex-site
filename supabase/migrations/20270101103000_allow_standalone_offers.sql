-- Allow commercial offers to exist before an execution project is created.
-- Existing offers keep their project links and existing PDF paths.
-- Standalone offer PDFs use: clients/<client_id>/offers/<quotation_code>/<file>.
begin;

alter table public.quotations
  alter column project_id drop not null;

-- Backfill the current primary-project relationship into the explicit link
-- table. Existing secondary links are left intact.
insert into public.quotation_projects(quotation_id,project_id,created_by)
select q.id,q.project_id,q.created_by
from public.quotations q
where q.project_id is not null
on conflict (quotation_id,project_id) do nothing;

comment on column public.quotations.project_id is
  'Optional primary project link. A quotation may exist before a project; additional project links are stored in quotation_projects.';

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

  if v_client_id is null then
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
      v_uid
    )
    returning id into v_client_id;

    v_client_created := true;
  else
    update public.clients
    set email = coalesce(nullif(p_client->>'email',''),email),
        locality = coalesce(nullif(p_client->>'locality',''),locality),
        address = coalesce(nullif(p_client->>'address',''),address),
        work_type = coalesce(nullif(p_client->>'work_type',''),work_type),
        updated_at = now()
    where id = v_client_id;
  end if;

  -- Preserve the old behavior by default. A standalone quotation explicitly
  -- sends create_project=false and leaves project_id NULL.
  if v_create_project then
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
      v_uid,
      v_uid,
      'manual_quotation'
    )
    returning id into v_project_id;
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

revoke all on function public.valmex_create_manual_offer(jsonb,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.valmex_create_manual_offer(jsonb,jsonb,jsonb,jsonb) to authenticated;

-- Project conversion is idempotent, and only an accepted commercial offer can
-- create a project. Existing project links remain reusable.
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

  if not v_q.is_current then
    raise exception 'Doar versiunea actuală a ofertei poate fi transformată în proiect.';
  end if;

  if v_q.status <> 'acceptata' then
    raise exception 'Oferta trebuie să fie acceptată înainte de crearea proiectului.';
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
    v_uid,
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

revoke all on function public.valmex_convert_quotation_to_project(uuid) from public, anon;
grant execute on function public.valmex_convert_quotation_to_project(uuid) to authenticated;

-- Allow users who already have the offer-PDF permission to resolve the
-- document registry entry and its immutable storage path, without granting
-- access to contracts, warranties, internal calculations, or other documents.
drop policy if exists "VALMEX quote creators view offer PDF document records" on public.documents;
create policy "VALMEX quote creators view offer PDF document records"
on public.documents for select to authenticated
using (
  category = 'oferta_client'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
);

-- Keep the existing project-path policies and add a separately scoped path
-- for quotes that do not yet have a project.
drop policy if exists "VALMEX standalone offer PDFs upload" on storage.objects;
create policy "VALMEX standalone offer PDFs upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'valmex-clienti'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
  and name ~ '^clients/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/offers/VMX-O-[0-9]+/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
  and exists (
    select 1
    from public.quotations q
    where q.client_id::text = split_part(name,'/',2)
      and q.quotation_code = split_part(name,'/',4)
      and q.deleted_at is null
  )
);

drop policy if exists "VALMEX standalone offer PDFs read for upsert" on storage.objects;
create policy "VALMEX standalone offer PDFs read for upsert"
on storage.objects for select to authenticated
using (
  bucket_id = 'valmex-clienti'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
  and name ~ '^clients/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/offers/VMX-O-[0-9]+/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
  and exists (
    select 1
    from public.quotations q
    where q.client_id::text = split_part(name,'/',2)
      and q.quotation_code = split_part(name,'/',4)
      and q.deleted_at is null
  )
);

drop policy if exists "VALMEX standalone offer PDFs replace" on storage.objects;
create policy "VALMEX standalone offer PDFs replace"
on storage.objects for update to authenticated
using (
  bucket_id = 'valmex-clienti'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
  and name ~ '^clients/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/offers/VMX-O-[0-9]+/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
  and exists (
    select 1
    from public.quotations q
    where q.client_id::text = split_part(name,'/',2)
      and q.quotation_code = split_part(name,'/',4)
      and q.deleted_at is null
  )
)
with check (
  bucket_id = 'valmex-clienti'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
  and name ~ '^clients/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/offers/VMX-O-[0-9]+/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
  and exists (
    select 1
    from public.quotations q
    where q.client_id::text = split_part(name,'/',2)
      and q.quotation_code = split_part(name,'/',4)
      and q.deleted_at is null
  )
);

drop policy if exists "VALMEX standalone offer PDFs delete" on storage.objects;
create policy "VALMEX standalone offer PDFs delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'valmex-clienti'
  and (public.current_user_role() = 'administrator' or public.has_crm_permission('quotes.pdf_client'))
  and name ~ '^clients/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/offers/VMX-O-[0-9]+/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'

  and exists (
    select 1
    from public.quotations q
    where q.client_id::text = split_part(name,'/',2)
      and q.quotation_code = split_part(name,'/',4)
  )
);

commit;
