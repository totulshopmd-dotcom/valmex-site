-- VALMEX warranty certificate issuance controls
alter table public.warranties
  add column if not exists work_category text,
  add column if not exists acceptance_date date,
  add column if not exists acceptance_document_id uuid references public.documents(id),
  add column if not exists issued_at timestamptz,
  add column if not exists issued_by uuid references auth.users(id),
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references auth.users(id),
  add column if not exists cancellation_reason text;

create sequence if not exists public.warranty_certificate_number_seq;
revoke all on sequence public.warranty_certificate_number_seq from public, anon, authenticated;
grant usage, select on sequence public.warranty_certificate_number_seq to service_role;

create table if not exists public.warranty_audit (
  id uuid primary key default gen_random_uuid(),
  warranty_id uuid not null references public.warranties(id),
  action text not null check (action in ('issued','cancelled')),
  actor_id uuid not null references auth.users(id),
  reason text,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.warranty_audit enable row level security;
drop policy if exists "VALMEX administrators view warranty audit" on public.warranty_audit;
create policy "VALMEX administrators view warranty audit" on public.warranty_audit
  for select to authenticated using (public.current_user_role() = 'administrator');

drop policy if exists "VALMEX authorized create warranties" on public.warranties;
drop policy if exists "VALMEX owners and administrators update warranties" on public.warranties;
drop policy if exists "VALMEX administrators delete warranties" on public.warranties;
create unique index if not exists warranties_active_project_category_uidx
  on public.warranties(project_id, work_category) where status='activa' and work_category is not null;

create or replace function public.valmex_block_issued_warranty_mutation()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if TG_OP='DELETE' then
    if old.issued_at is not null then raise exception 'Certificatele emise nu pot fi șterse. Folosește anularea administrativă.'; end if;
    return old;
  end if;
  if old.issued_at is not null and current_setting('app.valmex_warranty_cancel',true) is distinct from 'on' then
    raise exception 'Certificatul emis este imuabil. Modificarea directă nu este permisă.';
  end if;
  return new;
end; $$;
drop trigger if exists valmex_warranty_immutable on public.warranties;
create trigger valmex_warranty_immutable before update or delete on public.warranties
for each row execute function public.valmex_block_issued_warranty_mutation();

create or replace function public.valmex_issue_warranty(
  p_project_id uuid,p_client_id uuid,p_contract_id uuid,p_work_category text,
  p_acceptance_date date,p_acceptance_document_id uuid,p_warranty_terms text,
  p_coverage_details text,p_exclusions text default null
) returns public.warranties language plpgsql security definer set search_path=public as $$
declare v_project public.projects%rowtype; v_doc public.documents%rowtype;
  v_id uuid:=gen_random_uuid(); v_code text; v_row public.warranties%rowtype;
begin
  if auth.uid() is null or public.current_user_role()<>'administrator' then
    raise exception 'Numai administratorul poate emite certificate oficiale.';
  end if;
  if p_work_category not in ('acoperis','fatada_decorativa','fatada_amk') then raise exception 'Categoria lucrării nu este validă.'; end if;
  if p_acceptance_date is null or p_acceptance_document_id is null then raise exception 'Data recepției și procesul-verbal semnat sunt obligatorii.'; end if;
  if coalesce(trim(p_warranty_terms),'')='' or coalesce(trim(p_coverage_details),'')='' then raise exception 'Condițiile și acoperirea garanției sunt obligatorii.'; end if;
  select * into v_project from public.projects where id=p_project_id and client_id=p_client_id
    and status='finalizat' and deleted_at is null and is_converted=true;
  if not found then raise exception 'Certificatul poate fi emis doar pentru un proiect înregistrat oficial și finalizat.'; end if;
  if coalesce(trim(v_project.address),'')='' then raise exception 'Adresa lucrării trebuie completată în proiect.'; end if;
  select * into v_doc from public.documents where id=p_acceptance_document_id and project_id=p_project_id
    and category in ('proces_verbal_receptie','protocol_receptie','receptie');
  if not found then raise exception 'Nu a fost găsit un proces-verbal de recepție asociat proiectului.'; end if;
  if p_contract_id is not null and not exists(select 1 from public.contracts where id=p_contract_id and project_id=p_project_id and client_id=p_client_id) then
    raise exception 'Contractul selectat nu aparține proiectului.';
  end if;
  if exists(select 1 from public.warranties where project_id=p_project_id and work_category=p_work_category and status='activa') then
    raise exception 'Există deja un certificat activ pentru această categorie și proiect.';
  end if;
  v_code:='VMX-G-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('public.warranty_certificate_number_seq')::text,5,'0');
  insert into public.warranties(id,warranty_code,client_id,project_id,contract_id,warranty_type,start_date,end_date,
    warranty_terms,coverage_details,exclusions,status,created_by,work_category,acceptance_date,acceptance_document_id,issued_at,issued_by)
  values(v_id,v_code,p_client_id,p_project_id,p_contract_id,'completa',p_acceptance_date,
    (p_acceptance_date+interval '5 years')::date,trim(p_warranty_terms),trim(p_coverage_details),
    nullif(trim(p_exclusions),''),'activa',auth.uid(),p_work_category,p_acceptance_date,p_acceptance_document_id,now(),auth.uid())
  returning * into v_row;
  insert into public.warranty_audit(warranty_id,action,actor_id,snapshot) values(v_row.id,'issued',auth.uid(),to_jsonb(v_row));
  return v_row;
end; $$;

create or replace function public.valmex_cancel_warranty(p_warranty_id uuid,p_reason text)
returns public.warranties language plpgsql security definer set search_path=public as $$
declare v_row public.warranties%rowtype;
begin
  if auth.uid() is null or public.current_user_role()<>'administrator' then raise exception 'Numai administratorul poate anula certificate.'; end if;
  if coalesce(trim(p_reason),'')='' then raise exception 'Motivul anulării este obligatoriu.'; end if;
  select * into v_row from public.warranties where id=p_warranty_id for update;
  if not found then raise exception 'Certificatul nu a fost găsit.'; end if;
  if v_row.status<>'activa' then raise exception 'Doar certificatele active pot fi anulate.'; end if;
  perform set_config('app.valmex_warranty_cancel','on',true);
  update public.warranties set status='anulata',cancelled_at=now(),cancelled_by=auth.uid(),
    cancellation_reason=trim(p_reason),updated_at=now() where id=p_warranty_id returning * into v_row;
  insert into public.warranty_audit(warranty_id,action,actor_id,reason,snapshot)
  values(v_row.id,'cancelled',auth.uid(),trim(p_reason),to_jsonb(v_row));
  return v_row;
end; $$;
revoke all on function public.valmex_issue_warranty(uuid,uuid,uuid,text,date,uuid,text,text,text) from public,anon;
grant execute on function public.valmex_issue_warranty(uuid,uuid,uuid,text,date,uuid,text,text,text) to authenticated;
revoke all on function public.valmex_cancel_warranty(uuid,text) from public,anon;
grant execute on function public.valmex_cancel_warranty(uuid,text) to authenticated;
