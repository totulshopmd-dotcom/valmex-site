drop sequence public.valmex_voucher_code_seq;

drop policy if exists "Administrators insert VALMEX vouchers" on public.valmex_vouchers;
create policy "Administrators insert VALMEX vouchers"
 on public.valmex_vouchers for insert to authenticated
 with check ((select public.current_user_role())='administrator');

drop policy if exists "Administrators update VALMEX vouchers" on public.valmex_vouchers;
create policy "Administrators update VALMEX vouchers"
 on public.valmex_vouchers for update to authenticated
 using ((select public.current_user_role())='administrator')
 with check ((select public.current_user_role())='administrator');

drop policy if exists "Administrators insert VALMEX voucher transfers" on public.valmex_voucher_transfers;
create policy "Administrators insert VALMEX voucher transfers"
 on public.valmex_voucher_transfers for insert to authenticated
 with check ((select public.current_user_role())='administrator');

grant insert,update on public.valmex_vouchers to authenticated;
grant insert on public.valmex_voucher_transfers to authenticated;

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
 if exists(select 1 from public.valmex_vouchers where warranty_id=p_warranty_id) then
  raise exception 'Acest certificat are deja un voucher atribuit.';
 end if;
 v_code:='VMX-V-'||to_char(current_date,'YYYY')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.valmex_vouchers(
  warranty_id,voucher_code,original_client_id,original_first_name,original_last_name,original_phone,
  recipient_first_name,recipient_last_name,recipient_phone,assigned_by
 ) values(
  p_warranty_id,v_code,v_client.id,v_client.first_name,v_client.last_name,v_client.phone,
  trim(p_first_name),trim(p_last_name),trim(p_phone),auth.uid()
 ) returning * into v_row;
 return v_row;
end;
$$;

create or replace function public.valmex_transfer_voucher(
 p_voucher_id uuid,p_first_name text,p_last_name text,p_phone text,p_change_type text default 'transfer'
)
returns public.valmex_vouchers
language plpgsql security invoker set search_path=''
as $$
declare
 v_row public.valmex_vouchers%rowtype;
 v_warranty public.warranties%rowtype;
begin
 if auth.uid() is null or public.current_user_role()<>'administrator' then
  raise exception 'Numai administratorul poate modifica beneficiarul voucherului.';
 end if;
 if coalesce(p_change_type,'transfer') not in ('edit','transfer') then
  raise exception 'Tipul modificării nu este valid.';
 end if;
 if length(trim(coalesce(p_first_name,''))) not between 1 and 100
  or length(trim(coalesce(p_last_name,''))) not between 1 and 100
  or length(trim(coalesce(p_phone,''))) not between 3 and 40 then
  raise exception 'Completează prenumele, numele și un număr de telefon valid.';
 end if;
 select * into v_row from public.valmex_vouchers where id=p_voucher_id for update;
 if not found then raise exception 'Voucherul solicitat nu există.'; end if;
 select * into v_warranty from public.warranties where id=v_row.warranty_id;
 if not found or v_warranty.status='anulata' then
  raise exception 'Certificatul asociat nu mai este valid pentru modificare.';
 end if;
 if v_row.recipient_first_name=trim(p_first_name)
  and v_row.recipient_last_name=trim(p_last_name)
  and v_row.recipient_phone=trim(p_phone) then
  raise exception 'Datele beneficiarului nu s-au schimbat.';
 end if;
 insert into public.valmex_voucher_transfers(
  voucher_id,change_type,previous_first_name,previous_last_name,previous_phone,
  new_first_name,new_last_name,new_phone,transferred_by
 ) values(
  v_row.id,coalesce(p_change_type,'transfer'),v_row.recipient_first_name,v_row.recipient_last_name,
  v_row.recipient_phone,trim(p_first_name),trim(p_last_name),trim(p_phone),auth.uid()
 );
 update public.valmex_vouchers set
  recipient_first_name=trim(p_first_name),recipient_last_name=trim(p_last_name),
  recipient_phone=trim(p_phone),updated_at=now()
 where id=v_row.id returning * into v_row;
 return v_row;
end;
$$;

revoke all on function public.valmex_assign_voucher(uuid,text,text,text) from public,anon;
grant execute on function public.valmex_assign_voucher(uuid,text,text,text) to authenticated;
revoke all on function public.valmex_transfer_voucher(uuid,text,text,text,text) from public,anon;
grant execute on function public.valmex_transfer_voucher(uuid,text,text,text,text) to authenticated;