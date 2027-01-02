create or replace function public.valmex_verify_warranty(p_code text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
 v public.warranties%rowtype;
 v_voucher public.valmex_vouchers%rowtype;
 v_status text;
 v_phone_digits text;
begin
 if coalesce(trim(p_code),'')='' or length(trim(p_code))>40 then
  return jsonb_build_object('found',false);
 end if;

 select * into v
 from public.warranties
 where upper(warranty_code)=upper(trim(p_code))
 limit 1;

 if not found then
  return jsonb_build_object('found',false);
 end if;

 v_status:=case
  when v.status='anulata' then 'anulata'
  when v.status='activa' and v.end_date<current_date then 'expirata'
  when v.status='activa' then 'activa'
  else 'neconfirmata'
 end;

 select * into v_voucher
 from public.valmex_vouchers
 where project_id=v.project_id;

 v_phone_digits:=regexp_replace(coalesce(v_voucher.recipient_phone,''),'[^0-9]','','g');

 return jsonb_build_object(
  'found',true,
  'warranty_code',v.warranty_code,
  'status',v_status,
  'work_category',v.work_category,
  'acceptance_date',v.acceptance_date,
  'start_date',v.start_date,
  'end_date',v.end_date,
  'issued_at',v.issued_at,
  'voucher',case
   when v_voucher.id is not null and v.status<>'anulata' then
    jsonb_build_object(
     'code',v_voucher.voucher_code,
     'first_name',v_voucher.recipient_first_name,
     'last_name',v_voucher.recipient_last_name,
     'phone',case when v_phone_digits<>'' then '*** '||right(v_phone_digits,4) else null end,
     'assigned_at',v_voucher.assigned_at,
     'value_eur',v_voucher.value_eur,
     'redeemed',(v_voucher.redeemed_at is not null)
    )
   else null
  end
 );
end;
$function$;

revoke all on function public.valmex_verify_warranty(text) from public;
grant execute on function public.valmex_verify_warranty(text) to anon,authenticated,service_role;
