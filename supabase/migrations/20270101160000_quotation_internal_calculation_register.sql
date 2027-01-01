-- Store the internal result as structured data, tied to one exact quotation version.
-- This replaces client-name/phone matching for future Calculator LIVE offers.
begin;

create table if not exists public.quotation_internal_calculations (
  quotation_id uuid primary key references public.quotations(id) on delete cascade,
  estimated_result numeric(14,2) not null,
  currency text not null default 'MDL' check (currency = 'MDL'),
  source text not null check (source in ('calculator_live','archive_attach')),
  calculation_snapshot jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.quotation_internal_calculations is
  'Structured internal calculation result, linked to the exact quotation version. estimated_result is the pre-other-expenses result, not net profit.';

alter table public.quotation_internal_calculations enable row level security;

drop policy if exists quotation_internal_calculations_read_authorized on public.quotation_internal_calculations;
create policy quotation_internal_calculations_read_authorized
on public.quotation_internal_calculations
for select to authenticated
using (
  public.has_crm_permission('quotes.internal_costs')
  and public.has_crm_permission('quotes.internal_profit')
);

revoke all on table public.quotation_internal_calculations from public, anon, authenticated;
grant select on table public.quotation_internal_calculations to authenticated;

create or replace function public.valmex_save_quotation_internal_calculation(
  p_quotation_id uuid,
  p_estimated_result numeric,
  p_calculation_snapshot jsonb,
  p_source text default 'calculator_live'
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
  v_source text := coalesce(nullif(pg_catalog.btrim(p_source), ''), 'calculator_live');
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  if not public.has_crm_permission('quotes.internal_costs') then
    raise exception 'Nu ai permisiunea quotes.internal_costs.' using errcode = '42501';
  end if;

  if p_quotation_id is null then
    raise exception 'Oferta pentru calculul intern nu a fost identificată.';
  end if;

  if p_estimated_result is null
     or p_estimated_result::text in ('NaN','Infinity','-Infinity')
     or abs(p_estimated_result) > 999999999999.99 then
    raise exception 'Rezultatul calculului intern nu este o valoare numerică validă.';
  end if;

  if jsonb_typeof(coalesce(p_calculation_snapshot, 'null'::jsonb)) <> 'object'
     or pg_catalog.octet_length(p_calculation_snapshot::text) > 1048576 then
    raise exception 'Snapshot-ul calculului intern este invalid sau depășește limita permisă.';
  end if;

  if v_source not in ('calculator_live','archive_attach') then
    raise exception 'Sursa calculului intern nu este validă.';
  end if;

  select *
    into v_quote
  from public.quotations q
  where q.id = p_quotation_id
    and q.deleted_at is null
    and q.is_current is true
  for update;

  if not found then
    raise exception 'Doar oferta actuală și activă poate primi calculul intern.';
  end if;

  v_role := public.current_user_role();
  if v_role <> 'administrator' and v_quote.created_by <> v_uid then
    raise exception 'Poți salva calculul intern doar pentru o ofertă creată de tine.'
      using errcode = '42501';
  end if;

  insert into public.quotation_internal_calculations (
    quotation_id,
    estimated_result,
    currency,
    source,
    calculation_snapshot,
    created_by,
    updated_by
  )
  values (
    v_quote.id,
    round(p_estimated_result, 2),
    'MDL',
    v_source,
    p_calculation_snapshot,
    v_uid,
    v_uid
  )
  on conflict (quotation_id) do update
  set estimated_result = excluded.estimated_result,
      currency = excluded.currency,
      source = excluded.source,
      calculation_snapshot = excluded.calculation_snapshot,
      updated_by = excluded.updated_by,
      updated_at = now();

  return jsonb_build_object(
    'success', true,
    'quotation_id', v_quote.id,
    'quotation_code', v_quote.quotation_code,
    'estimated_result', round(p_estimated_result, 2),
    'currency', 'MDL',
    'source', v_source
  );
end;
$function$;

revoke all on function public.valmex_save_quotation_internal_calculation(uuid,numeric,jsonb,text) from public, anon;
grant execute on function public.valmex_save_quotation_internal_calculation(uuid,numeric,jsonb,text) to authenticated;

commit;
