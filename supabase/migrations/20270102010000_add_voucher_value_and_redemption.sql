alter table public.valmex_vouchers
 add column value_eur numeric(10,2) not null default 100
  check (value_eur between 100 and 800),
 add column value_source text not null default 'preset'
  check (value_source in ('preset','manual','automatic')),
 add column redeemed_at timestamptz,
 add column redeemed_by uuid references public.profiles(id),
 add column redemption_reference text;

create or replace function public.valmex_assign_voucher(
 p_warranty_id uuid,p_first_name text,p_last_name text,p_phone text,
 p_value_eur numeric,p_value_source text default 'preset'
)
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
 if p_value_eur is null or p_value_eur<100 or p_value_eur>800 then
  raise exception 'Valoarea voucherului trebuie să fie între 100 și 800 EUR.';
 end if;
 if coalesce(p_value_source,'') not in ('preset','manual','automatic') then
  raise exception 'Sursa valorii voucherului nu este validă.';
 end if;
 select * into v_warranty from public.warranties where id=p_warranty_id;
 if not found or v_warranty.issued_at is null or v_warranty.status='anulata' then
  raise exception 'Este necesar un certificat de garanție emis și neanulat.';
 end if;
 select * into v_project from public.projects
 where id=v_warranty.project_id and client_id=v_warranty.client_id and deleted_at is null;
 if not found then raise exception 'Proiectul asociat certificatului nu mai este activ.'; end if;
 select * into v_client from public.clients where id=v_warranty.client_id and deleted_at is null;
 if not found then raise exception 'Clientul original nu mai este disponibil în registrul activ.'; end if;
 if exists(select 1 from public.valmex_vouchers where project_id=v_project.id) then
  raise exception 'Acest proiect are deja un voucher atribuit.';
 end if;
 v_code:='VMX-V-'||to_char(current_date,'YYYY')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.valmex_vouchers(
  warranty_id,project_id,voucher_code,original_client_id,original_first_name,original_last_name,original_phone,
  recipient_first_name,recipient_last_name,recipient_phone,value_eur,value_source,assigned_by
 ) values(
  p_warranty_id,v_project.id,v_code,v_client.id,v_client.first_name,v_client.last_name,v_client.phone,
  trim(p_first_name),trim(p_last_name),trim(p_phone),p_value_eur,p_value_source,auth.uid()
 ) returning * into v_row;
 return v_row;
end;
$$;
revoke all on function public.valmex_assign_voucher(uuid,text,text,text,numeric,text) from public,anon;
grant execute on function public.valmex_assign_voucher(uuid,text,text,text,numeric,text) to authenticated;

create or replace function public.valmex_redeem_voucher(p_voucher_id uuid,p_reference text)
returns public.valmex_vouchers
language plpgsql security invoker set search_path=''
as $$
declare
 v_row public.valmex_vouchers%rowtype;
begin
 if auth.uid() is null or public.current_user_role()<>'administrator' then
  raise exception 'Numai administratorul poate înregistra utilizarea voucherului.';
 end if;
 if length(trim(coalesce(p_reference,''))) not between 1 and 120 then
  raise exception 'Introdu referința ofertei sau contractului.';
 end if;
 select * into v_row from public.valmex_vouchers where id=p_voucher_id for update;
 if not found then raise exception 'Voucherul nu există.'; end if;
 if v_row.redeemed_at is not null then
  raise exception 'Acest voucher a fost deja utilizat și nu poate fi folosit din nou.';
 end if;
 update public.valmex_vouchers
 set redeemed_at=now(),redeemed_by=auth.uid(),redemption_reference=trim(p_reference),updated_at=now()
 where id=p_voucher_id returning * into v_row;
 return v_row;
end;
$$;
revoke all on function public.valmex_redeem_voucher(uuid,text) from public,anon;
grant execute on function public.valmex_redeem_voucher(uuid,text) to authenticated;
