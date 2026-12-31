-- Editing an offer creates a new immutable quotation version.
-- Previous quotation rows and item rows remain untouched and continue to back
-- their PDFs, comments, refusals, reminders, contracts and document metadata.
begin;

create or replace function public.valmex_create_quotation_revision(
  p_quotation_id uuid,
  p_header jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_old public.quotations%rowtype;
  v_new public.quotations%rowtype;
  v_item jsonb;
  v_next_version integer;
  v_primary_project_id uuid;
  v_item_count integer := 0;
  v_total numeric(14,2) := 0;
  v_schedule_total numeric(14,2) := 0;
  v_schedule_rows integer := 0;
  v_discount numeric(7,3);
  v_line_total numeric(14,2);
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari') then
    raise exception 'Doar administratorul sau utilizatorul de vânzări poate edita oferta.';
  end if;
  if not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea quotes.create.' using errcode = '42501';
  end if;

  select * into v_old
  from public.quotations
  where id = p_quotation_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Oferta nu există sau este arhivată.';
  end if;

  if v_role <> 'administrator' and v_old.created_by <> v_uid then
    raise exception 'Poți crea o versiune nouă doar pentru ofertele proprii.' using errcode = '42501';
  end if;

  if not v_old.is_current then
    raise exception 'Doar versiunea actuală poate fi editată. Versiunile istorice sunt păstrate pentru consultare.';
  end if;

  if v_old.status = 'refuzata' then
    raise exception 'O ofertă refuzată nu poate fi editată. Creează o ofertă nouă.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_old.client_id::text || ':' || v_old.quotation_code,0)
  );

  if jsonb_typeof(coalesce(p_header,'null')) <> 'object' then
    raise exception 'Datele ofertei sunt invalide.';
  end if;

  if jsonb_typeof(coalesce(p_items,'null')) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 100 then
    raise exception 'Oferta trebuie să conțină între 1 și 100 de poziții.';
  end if;

  if pg_catalog.octet_length(coalesce(p_header,'{}')::text)
     + pg_catalog.octet_length(p_items::text) > 1048576 then
    raise exception 'Datele versiunii ofertei depășesc limita permisă.';
  end if;

  if pg_catalog.btrim(coalesce(p_header->>'title','')) = '' then
    raise exception 'Titlul ofertei este obligatoriu.';
  end if;

  v_discount := coalesce(nullif(p_header->>'discount_percent','')::numeric,v_old.discount_percent);
  if v_discount < 0 or v_discount > 100 then
    raise exception 'Reducerea totală trebuie să fie între 0 și 100%.';
  end if;

  if jsonb_typeof(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) <> 'array' then
    raise exception 'Graficul de plată trebuie să fie o listă de tranșe.';
  end if;

  -- Resolve a currently active primary project, while retaining every
  -- historical project relation in quotation_projects below.
  select p.id into v_primary_project_id
  from public.projects p
  where p.id = v_old.project_id
    and p.client_id = v_old.client_id
    and p.deleted_at is null;

  if v_primary_project_id is null then
    select p.id into v_primary_project_id
    from public.quotation_projects qp
    join public.projects p on p.id = qp.project_id
    join public.quotations chain_q on chain_q.id = qp.quotation_id
    where chain_q.client_id = v_old.client_id
      and chain_q.quotation_code = v_old.quotation_code
      and p.client_id = v_old.client_id
      and p.deleted_at is null
    order by qp.created_at asc
    limit 1;
  end if;

  select coalesce(max(version),0)+1
  into v_next_version
  from public.quotations
  where client_id = v_old.client_id
    and quotation_code = v_old.quotation_code;

  -- A version chain has only one current row.
  update public.quotations
  set is_current = false,
      updated_at = now()
  where client_id = v_old.client_id
    and quotation_code = v_old.quotation_code
    and deleted_at is null
    and is_current = true;

  insert into public.quotations(
    quotation_code,version,client_id,project_id,title,status,issue_date,
    valid_until,discount_percent,notes,terms,created_by,is_current,payment_schedule
  )
  values(
    v_old.quotation_code,
    v_next_version,
    v_old.client_id,
    v_primary_project_id,
    pg_catalog.btrim(p_header->>'title'),
    'ciorna',
    current_date,
    nullif(p_header->>'valid_until','')::date,
    v_discount,
    nullif(p_header->>'notes',''),
    nullif(p_header->>'terms',''),
    v_uid,
    true,
    coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)
  )
  returning * into v_new;

  -- Keep every direct and secondary project relation from the full version
  -- chain; do not duplicate an existing relationship.
  insert into public.quotation_projects(quotation_id,project_id,created_by)
  select v_new.id,links.project_id,v_uid
  from (
    select q.project_id
    from public.quotations q
    where q.client_id = v_old.client_id
      and q.quotation_code = v_old.quotation_code
      and q.project_id is not null
    union
    select qp.project_id
    from public.quotation_projects qp
    join public.quotations q on q.id = qp.quotation_id
    where q.client_id = v_old.client_id
      and q.quotation_code = v_old.quotation_code
  ) links
  join public.projects p on p.id = links.project_id
  where p.client_id = v_old.client_id
  on conflict (quotation_id,project_id) do nothing;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_item_count := v_item_count + 1;

    if pg_catalog.btrim(coalesce(v_item->>'name','')) = '' then
      raise exception 'Există o poziție fără denumire.';
    end if;

    if coalesce(nullif(v_item->>'quantity','')::numeric,0) <= 0 then
      raise exception 'Cantitatea trebuie să fie mai mare decât zero.';
    end if;

    if coalesce(nullif(v_item->>'unit_price','')::numeric,0) < 0 then
      raise exception 'Prețul unitar nu poate fi negativ.';
    end if;

    if coalesce(nullif(v_item->>'discount_percent','')::numeric,0) < 0
       or coalesce(nullif(v_item->>'discount_percent','')::numeric,0) > 100 then
      raise exception 'Reducerea unei poziții trebuie să fie între 0 și 100%.';
    end if;

    if coalesce(nullif(v_item->>'direction','')::smallint,1) not in (-1,1) then
      raise exception 'Sensul unei poziții trebuie să fie adunare sau scădere.';
    end if;

    v_line_total := round(
      (v_item->>'quantity')::numeric
      * (v_item->>'unit_price')::numeric
      * (1 - coalesce(nullif(v_item->>'discount_percent','')::numeric,0) / 100)
      * coalesce(nullif(v_item->>'direction','')::smallint,1),
      2
    );
    v_total := v_total + v_line_total;

    insert into public.quotation_items(
      quotation_id,item_type,name,description,quantity,unit,unit_price,
      discount_percent,direction,position
    )
    values(
      v_new.id,
      coalesce(nullif(v_item->>'item_type',''),'lucrare'),
      pg_catalog.btrim(v_item->>'name'),
      nullif(v_item->>'description',''),
      (v_item->>'quantity')::numeric,
      coalesce(nullif(v_item->>'unit',''),'buc'),
      (v_item->>'unit_price')::numeric,
      coalesce(nullif(v_item->>'discount_percent','')::numeric,0),
      coalesce(nullif(v_item->>'direction','')::smallint,1),
      coalesce(nullif(v_item->>'position','')::integer,v_item_count)
    );
  end loop;

  v_total := round(v_total * (1 - v_discount/100),2);

  if v_total < 0 then
    raise exception 'Valoarea totală a ofertei nu poate fi negativă.';
  end if;

  if jsonb_array_length(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) > 0 then
    select
      coalesce(sum((schedule_row.value->>'amount')::numeric),0),
      count(*)::integer
    into v_schedule_total,v_schedule_rows
    from jsonb_array_elements(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) as schedule_row(value)
    where coalesce(schedule_row.value->>'type','') <> 'valmex_manual_installments'
      and schedule_row.value ? 'amount';

    if exists (
      select 1
      from jsonb_array_elements(coalesce(p_header->'payment_schedule',v_old.payment_schedule,'[]'::jsonb)) as schedule_row(value)
      where coalesce(schedule_row.value->>'type','') <> 'valmex_manual_installments'
        and (
          jsonb_typeof(schedule_row.value) <> 'object'
          or not (schedule_row.value ? 'amount')
          or nullif(schedule_row.value->>'amount','') is null
          or (schedule_row.value->>'amount')::numeric <= 0
          or pg_catalog.btrim(coalesce(schedule_row.value->>'label','')) = ''
        )
    ) then
      raise exception 'Completează corect denumirea și suma fiecărei tranșe.';
    end if;

    -- Calculator LIVE financing metadata is preserved as a separate schedule
    -- object; it is not a standard installment row and has no "amount".
    if v_schedule_rows > 0 and abs(v_total-v_schedule_total) > 0.01 then
      raise exception 'Totalul tranșelor trebuie să coincidă cu valoarea ofertei după reducere.';
    end if;
  end if;

  return jsonb_build_object(
    'success',true,
    'quotation_id',v_new.id,
    'quotation_code',v_new.quotation_code,
    'version',v_new.version,
    'previous_quotation_id',v_old.id,
    'items_count',v_item_count,
    'total',v_total,
    'project_id',v_new.project_id
  );
end;
$function$;

revoke all on function public.valmex_create_quotation_revision(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.valmex_create_quotation_revision(uuid,jsonb,jsonb) to authenticated;

commit;
