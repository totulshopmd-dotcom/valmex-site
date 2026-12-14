-- Allow officially coded, active, finalized projects to receive warranty certificates.
-- The internal is_converted flag is not proof of official registration.
create or replace function public.valmex_issue_warranty(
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
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active = true and p.role = 'administrator'
  ) then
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
    or coalesce(trim(p_exclusions),'') = ''
    or coalesce(trim(p_warranty_terms_ru),'') = ''
    or coalesce(trim(p_coverage_details_ru),'') = ''
    or coalesce(trim(p_exclusions_ru),'') = '' then
    raise exception 'Condițiile, lucrările acoperite și excluderile trebuie completate în română și rusă.';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id
    and client_id = p_client_id
    and status = 'finalizat'
    and deleted_at is null;
  if not found then
    raise exception 'Certificatul poate fi emis doar pentru un proiect oficial, activ și finalizat.';
  end if;
  if coalesce(trim(v_project.project_code),'') = '' then
    raise exception 'Proiectul nu are un cod oficial. Verifică înregistrarea proiectului.';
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
    v_id,v_code,p_client_id,p_project_id,p_contract_id,'manopera',
    p_acceptance_date,(p_acceptance_date + interval '5 years')::date,
    trim(p_warranty_terms),trim(p_coverage_details),trim(p_exclusions),
    'activa',auth.uid(),p_work_category,p_acceptance_date,p_acceptance_document_id,now(),auth.uid(),
    trim(p_warranty_terms_ru),trim(p_coverage_details_ru),trim(p_exclusions_ru),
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
