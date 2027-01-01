-- Record offer transmission attempts separately from confirmed sending.
-- Opening WhatsApp/Viber is not proof that a message or PDF was sent.
begin;

create table if not exists public.quotation_transmissions (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  channel text not null check (channel = any (array[
    'whatsapp'::text,
    'viber'::text,
    'email'::text,
    'phone'::text,
    'manual'::text,
    'other'::text
  ])),
  status text not null check (status = any (array[
    'link_opened'::text,
    'sent_confirmed'::text
  ])),
  recipient text,
  notes text,
  sent_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists quotation_transmissions_quote_created_idx
  on public.quotation_transmissions(quotation_id,created_at desc);

create index if not exists quotation_transmissions_created_by_idx
  on public.quotation_transmissions(created_by);

do $quotation_transmission_publication$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(
       select 1 from pg_publication_tables
       where pubname='supabase_realtime'
         and schemaname='public'
         and tablename='quotation_transmissions'
     ) then
    alter publication supabase_realtime add table public.quotation_transmissions;
  end if;
end $quotation_transmission_publication$;

alter table public.quotation_transmissions enable row level security;
revoke all on public.quotation_transmissions from anon,public;
grant select,insert on public.quotation_transmissions to authenticated;

drop policy if exists "VALMEX users view offer transmissions" on public.quotation_transmissions;
create policy "VALMEX users view offer transmissions"
on public.quotation_transmissions for select to authenticated
using (
  public.has_crm_permission('quotes.create')
  and exists (
    select 1 from public.quotations q
    where q.id = quotation_id and q.deleted_at is null
  )
);

drop policy if exists "VALMEX users log offer transmission attempts" on public.quotation_transmissions;
create policy "VALMEX users log offer transmission attempts"
on public.quotation_transmissions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.has_crm_permission('quotes.create')
  and status = 'link_opened'
  and sent_at is null
  and exists (
    select 1 from public.quotations q
    where q.id = quotation_id and q.deleted_at is null and q.is_current = true
  )
);

drop trigger if exists audit_changes on public.quotation_transmissions;
create trigger audit_changes
after insert on public.quotation_transmissions
for each row execute function public.capture_crm_audit();

create or replace function public.valmex_confirm_quotation_transmission(
  p_quotation_id uuid,
  p_channel text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_quote public.quotations%rowtype;
  v_transmission_id uuid;
  v_sent_at timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee')
     or not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea de a confirma expedierea ofertelor.' using errcode = '42501';
  end if;

  if p_channel is null or p_channel not in ('whatsapp','viber','email','phone','manual','other') then
    raise exception 'Selectează un canal valid de transmitere.';
  end if;

  select * into v_quote
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Oferta nu există sau este arhivată.';
  end if;

  if not v_quote.is_current then
    raise exception 'Nu poți confirma transmiterea unei versiuni istorice.';
  end if;

  if v_role <> 'administrator' and v_quote.created_by <> v_uid then
    raise exception 'Poți confirma expedierea doar pentru ofertele create de tine.';
  end if;

  if v_quote.status not in ('ciorna','trimisa','transmisa') then
    raise exception 'Doar o ofertă în ciornă sau deja transmisă poate fi marcată ca expediată.';
  end if;

  update public.quotations
  set status = 'transmisa',
      updated_at = v_sent_at
  where id = v_quote.id;

  insert into public.quotation_transmissions(
    quotation_id,channel,status,recipient,notes,sent_at,created_by
  )
  select
    v_quote.id,
    p_channel,
    'sent_confirmed',
    nullif(c.phone,''),
    nullif(pg_catalog.btrim(coalesce(p_notes,'')),''),
    v_sent_at,
    v_uid
  from public.clients c
  where c.id = v_quote.client_id
  returning id into v_transmission_id;

  if v_transmission_id is null then
    raise exception 'Nu am putut înregistra expedierea ofertei.';
  end if;

  return jsonb_build_object(
    'success',true,
    'quotation_id',v_quote.id,
    'status','transmisa',
    'transmission_id',v_transmission_id,
    'channel',p_channel,
    'sent_at',v_sent_at
  );
end;
$function$;

revoke all on function public.valmex_confirm_quotation_transmission(uuid,text,text) from public,anon;
grant execute on function public.valmex_confirm_quotation_transmission(uuid,text,text) to authenticated;

comment on table public.quotation_transmissions is
  'Immutable audit trail of offer transmission attempts and manually confirmed sending. A link_opened event is not proof of sending or opening by the client.';

commit;
