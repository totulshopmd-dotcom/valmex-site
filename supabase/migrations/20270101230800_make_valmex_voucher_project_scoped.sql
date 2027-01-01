alter table public.valmex_vouchers add column project_id uuid;
update public.valmex_vouchers v set project_id=w.project_id
from public.warranties w where w.id=v.warranty_id;
alter table public.valmex_vouchers alter column project_id set not null;
alter table public.valmex_vouchers alter column warranty_id drop not null;
alter table public.valmex_vouchers drop constraint valmex_vouchers_warranty_id_key;
alter table public.valmex_vouchers drop constraint valmex_vouchers_warranty_id_fkey;
alter table public.valmex_vouchers add constraint valmex_vouchers_project_id_fkey
 foreign key(project_id) references public.projects(id) on delete cascade;
alter table public.valmex_vouchers add constraint valmex_vouchers_warranty_id_fkey
 foreign key(warranty_id) references public.warranties(id) on delete set null;
alter table public.valmex_vouchers add constraint valmex_vouchers_project_id_key unique(project_id);

create or replace function public.valmex_assign_voucher(p_warranty_id uuid,p_first_name text,p_last_name text,p_phone text)
returns public.valmex_vouchers
language plpgsql security invoker set search_path=''
as $$
declare
 v_warranty public.warranties%rowtype;
 v_project public.projects%rowtype;
 v_client public.clients%rowtype;
 v_row public.valmex_vouchers%rowtype;
 v_code text;
begin
 if auth.uid() is null or public.current_user_role()<>'administrator' then
  raise exception 'Numai administratorul poate atribui vouchere.';
 end if;
 if length(trim(coalesce(p_first_name,''))) not between 1 and 100
  or length(trim(coalesce(p_last_name,''))) not between 1 and 100
  or length(trim(coalesce(p_phone,''))) not between 3 and 40 then
  raise exception 'Completează prenumele, numele și un număr de telefon valid.';
 end if;
 select * into v_warranty from public.warranties where id=p_warranty_id;
 if not found or v_warranty.issued_at is null or v_warranty.status='anulata' then
  raise exception 'Este necesar un certificat de garanție emis și neanulat.';
 end if;
 select * into v_project from public.projects
 where id=v_warranty.project_id and client_id=v_warranty.client_id
  and status='finalizat' and deleted_at is null;
 if not found then raise exception 'Voucherul poate fi atribuit doar unui proiect finalizat și activ.'; end if;
 select * into v_client from public.clients where id=v_warranty.client_id and deleted_at is null;
 if not found then raise exception 'Clientul original nu mai este disponibil în registrul activ.'; end if;
 if exists(select 1 from public.valmex_vouchers where project_id=v_project.id) then
  raise exception 'Acest proiect are deja un voucher atribuit.';
 end if;
 v_code:='VMX-V-'||to_char(current_date,'YYYY')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.valmex_vouchers(
  warranty_id,project_id,voucher_code,original_client_id,original_first_name,original_last_name,original_phone,
  recipient_first_name,recipient_last_name,recipient_phone,assigned_by
 ) values(
  p_warranty_id,v_project.id,v_code,v_client.id,v_client.first_name,v_client.last_name,v_client.phone,
  trim(p_first_name),trim(p_last_name),trim(p_phone),auth.uid()
 ) returning * into v_row;
 return v_row;
end;
$$;

create or replace function public.valmex_verify_warranty(p_code text)
returns jsonb
language plpgsql security definer set search_path='public'
as $function$
declare
 v public.warranties%rowtype;
 v_voucher public.valmex_vouchers%rowtype;
 v_status text;
begin
 if coalesce(trim(p_code),'')='' or length(trim(p_code))>40 then
  return jsonb_build_object('found',false);
 end if;
 select * into v from public.warranties
 where upper(warranty_code)=upper(trim(p_code)) limit 1;
 if not found then return jsonb_build_object('found',false); end if;
 v_status:=case
  when v.status='anulata' then 'anulata'
  when v.status='activa' and v.end_date<current_date then 'expirata'
  when v.status='activa' then 'activa'
  else 'neconfirmata' end;
 select * into v_voucher from public.valmex_vouchers where project_id=v.project_id;
 return jsonb_build_object(
  'found',true,'warranty_code',v.warranty_code,'status',v_status,
  'work_category',v.work_category,'acceptance_date',v.acceptance_date,
  'start_date',v.start_date,'end_date',v.end_date,'issued_at',v.issued_at,
  'voucher',case when v_voucher.id is not null and v.status<>'anulata' then
   jsonb_build_object('code',v_voucher.voucher_code,'first_name',v_voucher.recipient_first_name,
    'last_name',v_voucher.recipient_last_name,'phone',v_voucher.recipient_phone,
    'assigned_at',v_voucher.assigned_at)
   else null end
 );
end;
$function$;
