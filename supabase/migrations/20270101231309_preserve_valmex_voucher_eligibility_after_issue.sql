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
  recipient_first_name,recipient_last_name,recipient_phone,assigned_by
 ) values(
  p_warranty_id,v_project.id,v_code,v_client.id,v_client.first_name,v_client.last_name,v_client.phone,
  trim(p_first_name),trim(p_last_name),trim(p_phone),auth.uid()
 ) returning * into v_row;
 return v_row;
end;
$$;
