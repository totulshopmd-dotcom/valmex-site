-- VALMEX bilingual warranty certificates (RO/RU), with separate manufacturer warranty details.
alter table public.warranties
  add column if not exists warranty_terms_ru text,
  add column if not exists coverage_details_ru text,
  add column if not exists exclusions_ru text,
  add column if not exists materials_details text,
  add column if not exists materials_details_ru text,
  add column if not exists manufacturer_warranty_terms text,
  add column if not exists manufacturer_warranty_terms_ru text,
  add column if not exists manufacturer_warranty_reference text;

-- Replace the former Romanian-only issuance RPC. Issued warranty rows remain immutable;
-- all new bilingual content is inserted atomically at issuance.
drop function if exists public.valmex_issue_warranty(uuid,uuid,uuid,text,date,uuid,text,text,text);

create function public.valmex_issue_warranty(
  p_project_id uuid,
  p_client_id uuid,
  p_contract_id uuid,
  p_work_category text,
  p_acceptance_date date,
  p_acceptance_document_id uuid,
  p_warranty_terms text,
  p_coverage_details text,
  p_exclusions text,
  p_warranty_terms_ru text,
  p_coverage_details_ru text,
  p_exclusions_ru text,
  p_materials_details text,
  p_materials_details_ru text,
  p_manufacturer_warranty_terms text,
  p_manufacturer_warranty_terms_ru text,
  p_manufacturer_warranty_reference text
)
returns public.warranties
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_project public.projects%rowtype;
  v_doc public.documents%rowtype;
  v_id uuid := gen_random_uuid();
  v_code text;
  v_row public.warranties%rowtype;
begin
  if auth.uid() is null or public.current_user_role() <> 'administrator' then
    raise exception 'Numai administratorul poate emite certificate oficiale.';
  end if;

  if p_work_category is null or p_work_category not in (
    'acoperis','fatada_decorativa','fatada_amk','pavaj','gard','poarta','renovare','alta'
  ) then
    raise exception 'Categoria lucrării nu este validă.';
  end if;

  if p_acceptance_date is null then
    raise exception 'Data recepției lucrării este obligatorie.';
  end if;
  if p_acceptance_date > current_date then
    raise exception 'Data recepției nu poate fi în viitor.';
  end if;
  if p_acceptance_document_id is null then
    raise exception 'Documentul de predare sau recepție este obligatoriu.';
  end if;

  if coalesce(trim(p_warranty_terms),'') = ''
    or coalesce(trim(p_coverage_details),'') = ''
    or coalesce(trim(p_warranty_terms_ru),'') = ''
    or coalesce(trim(p_coverage_details_ru),'') = '' then
    raise exception 'Condițiile și lucrările acoperite trebuie completate în română și rusă.';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
    and client_id = p_client_id
    and status = 'finalizat'
    and deleted_at is null
    and is_converted = true;
  if not found then
    raise exception 'Certificatul poate fi emis doar pentru un proiect înregistrat oficial și finalizat.';
  end if;
  if coalesce(trim(v_project.address),'') = '' then
    raise exception 'Adresa lucrării trebuie completată în proiect.';
  end if;

  select * into v_doc
  from public.documents
  where id = p_acceptance_document_id
    and project_id = p_project_id
    and client_id = p_client_id
    and category in (
      'act_predare_primire','act_receptie','proces_verbal_receptie',
      'protocol_receptie','receptie'
    );
  if not found then
    raise exception 'Documentul selectat nu aparține proiectului sau nu este un document de predare/recepție acceptat.';
  end if;

  if p_contract_id is not null and not exists (
    select 1 from public.contracts
    where id = p_contract_id
      and project_id = p_project_id
      and client_id = p_client_id
  ) then
    raise exception 'Contractul selectat nu aparține proiectului.';
  end if;

  if exists (
    select 1 from public.warranties
    where project_id = p_project_id
      and work_category = p_work_category
      and status = 'activa'
  ) then
    raise exception 'Există deja un certificat activ pentru această categorie și proiect.';
  end if;

  v_code := 'VMX-G-' || to_char(current_date,'YYYY') || '-' ||
    lpad(nextval('public.warranty_certificate_number_seq')::text,5,'0');

  insert into public.warranties(
    id,warranty_code,client_id,project_id,contract_id,warranty_type,
    start_date,end_date,warranty_terms,coverage_details,exclusions,status,
    created_by,work_category,acceptance_date,acceptance_document_id,issued_at,issued_by,
    warranty_terms_ru,coverage_details_ru,exclusions_ru,
    materials_details,materials_details_ru,
    manufacturer_warranty_terms,manufacturer_warranty_terms_ru,manufacturer_warranty_reference
  )
  values(
    v_id,v_code,p_client_id,p_project_id,p_contract_id,'completa',
    p_acceptance_date,(p_acceptance_date + interval '5 years')::date,
    trim(p_warranty_terms),trim(p_coverage_details),nullif(trim(p_exclusions),''),
    'activa',auth.uid(),p_work_category,p_acceptance_date,p_acceptance_document_id,now(),auth.uid(),
    trim(p_warranty_terms_ru),trim(p_coverage_details_ru),nullif(trim(p_exclusions_ru),''),
    nullif(trim(p_materials_details),''),nullif(trim(p_materials_details_ru),''),
    nullif(trim(p_manufacturer_warranty_terms),''),nullif(trim(p_manufacturer_warranty_terms_ru),''),
    nullif(trim(p_manufacturer_warranty_reference),'')
  )
  returning * into v_row;

  insert into public.warranty_audit(warranty_id,action,actor_id,snapshot)
  values(v_row.id,'issued',auth.uid(),to_jsonb(v_row));

  return v_row;
end;
$function$;

revoke all on function public.valmex_issue_warranty(
  uuid,uuid,uuid,text,date,uuid,text,text,text,text,text,text,text,text,text,text,text
) from public, anon;
grant execute on function public.valmex_issue_warranty(
  uuid,uuid,uuid,text,date,uuid,text,text,text,text,text,text,text,text,text,text,text
) to authenticated;

comment on column public.warranties.warranty_terms_ru is 'Condițiile garanției în limba rusă pentru certificatul bilingv.';
comment on column public.warranties.materials_details is 'Date tehnice despre materialele montate, completate separat de garanția de execuție VALMEX.';
comment on column public.warranties.manufacturer_warranty_terms is 'Condițiile garanției producătorului; nu se confundă cu garanția de execuție VALMEX.';
