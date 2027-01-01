create sequence public.valmex_voucher_code_seq;
revoke all on sequence public.valmex_voucher_code_seq from public, anon, authenticated;

create table public.valmex_vouchers (
 id uuid primary key default gen_random_uuid(),
 warranty_id uuid not null unique references public.warranties(id) on delete cascade,
 voucher_code text not null unique,
 original_client_id uuid references public.clients(id) on delete set null,
 original_first_name text not null,
 original_last_name text not null,
 original_phone text not null,
 recipient_first_name text not null check (length(trim(recipient_first_name)) between 1 and 100),
 recipient_last_name text not null check (length(trim(recipient_last_name)) between 1 and 100),
 recipient_phone text not null check (length(trim(recipient_phone)) between 3 and 40),
 assigned_at timestamptz not null default now(),
 assigned_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.valmex_voucher_transfers (
 id uuid primary key default gen_random_uuid(),
 voucher_id uuid not null references public.valmex_vouchers(id) on delete cascade,
 change_type text not null default 'transfer' check (change_type in ('edit','transfer')),
 previous_first_name text not null,
 previous_last_name text not null,
 previous_phone text not null,
 new_first_name text not null,
 new_last_name text not null,
 new_phone text not null,
 transferred_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create index valmex_voucher_transfers_voucher_created_idx on public.valmex_voucher_transfers(voucher_id,created_at desc);

alter table public.valmex_vouchers enable row level security;
alter table public.valmex_voucher_transfers enable row level security;
revoke all on public.valmex_vouchers,public.valmex_voucher_transfers from public,anon,authenticated;
grant select on public.valmex_vouchers,public.valmex_voucher_transfers to authenticated;

create policy "Administrators view VALMEX vouchers"
 on public.valmex_vouchers for select to authenticated
 using ((select public.current_user_role())='administrator');
create policy "Administrators view VALMEX voucher transfers"
 on public.valmex_voucher_transfers for select to authenticated
 using ((select public.current_user_role())='administrator');

create or replace function public.valmex_assign_voucher(p_warranty_id uuid,p_first_name text,p_last_name text,p_phone text)
returns public.valmex_vouchers
language plpgsql security definer set search_path=''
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
 v_code:='VMX-V-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('public.valmex_voucher_code_seq')::text,5,'0');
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
language plpgsql security definer set search_path=''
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
 select * into v_voucher from public.valmex_vouchers where warranty_id=v.id;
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
