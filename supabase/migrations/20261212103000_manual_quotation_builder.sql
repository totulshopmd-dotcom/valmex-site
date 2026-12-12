create or replace function public.valmex_create_manual_offer(
  p_client jsonb,
  p_project jsonb,
  p_quotation jsonb,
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
  v_phone text;
  v_client_id uuid;
  v_project_id uuid;
  v_quotation_id uuid;
  v_client_code text;
  v_project_code text;
  v_quotation_code text;
  v_next bigint;
  v_count integer;
  v_item jsonb;
begin
  if v_uid is null then raise exception 'Utilizator neautentificat.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_uid and p.active=true;
  if v_role is null or v_role not in ('administrator','vanzari','responsabil_santier','employee') then
    raise exception 'Rolul contului nu permite crearea ofertelor.';
  end if;
  if not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea quotes.create.';
  end if;
  if jsonb_typeof(coalesce(p_items,'null'))<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>100 then
    raise exception 'Oferta trebuie să conțină între 1 și 100 de poziții.';
  end if;
  if pg_catalog.octet_length(coalesce(p_client,'{}')::text)+pg_catalog.octet_length(coalesce(p_project,'{}')::text)+pg_catalog.octet_length(coalesce(p_quotation,'{}')::text)+pg_catalog.octet_length(p_items::text)>1048576 then
    raise exception 'Datele ofertei depășesc limita permisă.';
  end if;
  v_phone := pg_catalog.regexp_replace(coalesce(p_client->>'phone',''),'[^0-9]','','g');
  if pg_catalog.length(v_phone)<8 then raise exception 'Numărul de telefon nu este valid.'; end if;
  if pg_catalog.btrim(coalesce(p_client->>'first_name',''))='' or pg_catalog.btrim(coalesce(p_client->>'last_name',''))='' then
    raise exception 'Numele și prenumele clientului sunt obligatorii.';
  end if;
  if pg_catalog.btrim(coalesce(p_quotation->>'title',''))='' then raise exception 'Titlul ofertei este obligatoriu.'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone,0));
  select count(*) into v_count from public.clients c
    where pg_catalog.regexp_replace(c.phone,'[^0-9]','','g')=v_phone and c.deleted_at is null;
  if v_count>1 then raise exception 'Există mai mulți clienți activi cu acest număr. Verifică fișa clientului.'; end if;
  select c.id into v_client_id from public.clients c
    where pg_catalog.regexp_replace(c.phone,'[^0-9]','','g')=v_phone and c.deleted_at is null
    order by c.created_at asc limit 1;

  if v_client_id is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-client-code',0));
    select coalesce(max(substring(client_code from '([0-9]+)$')::bigint),0)+1 into v_next
      from public.clients where client_code ~ '^VMX-C-[0-9]+$';
    v_client_code := 'VMX-C-'||lpad(v_next::text,4,'0');
    insert into public.clients(client_code,first_name,last_name,phone,email,locality,address,work_type,source,created_by,assigned_to)
    values(v_client_code,pg_catalog.btrim(p_client->>'first_name'),pg_catalog.btrim(p_client->>'last_name'),
      p_client->>'phone',nullif(p_client->>'email',''),nullif(p_client->>'locality',''),
      nullif(p_client->>'address',''),nullif(p_client->>'work_type',''),'Ofertă manuală',v_uid,v_uid)
    returning id into v_client_id;
  else
    update public.clients set
      email=coalesce(nullif(p_client->>'email',''),email),
      locality=coalesce(nullif(p_client->>'locality',''),locality),
      address=coalesce(nullif(p_client->>'address',''),address),
      work_type=coalesce(nullif(p_client->>'work_type',''),work_type),
      updated_at=now()
    where id=v_client_id;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-project-code',0));
  select coalesce(max(substring(project_code from '([0-9]+)$')::bigint),0)+1 into v_next
    from public.projects where project_code ~ '^VMX-P-[0-9]+$';
  v_project_code := 'VMX-P-'||lpad(v_next::text,4,'0');
  insert into public.projects(project_code,client_id,title,work_type,address,manager_id,created_by,source_origin)
  values(v_project_code,v_client_id,coalesce(nullif(p_project->>'title',''),p_quotation->>'title'),
    coalesce(nullif(p_project->>'work_type',''),nullif(p_client->>'work_type',''),'acoperis'),
    coalesce(nullif(p_project->>'address',''),nullif(p_client->>'address',''),nullif(p_client->>'locality','')),
    v_uid,v_uid,'manual_quotation')
  returning id into v_project_id;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-quotation-code',0));
  select coalesce(max(substring(quotation_code from '([0-9]+)$')::bigint),0)+1 into v_next
    from public.quotations where quotation_code ~ '^VMX-O-[0-9]+$';
  v_quotation_code := 'VMX-O-'||lpad(v_next::text,4,'0');

  insert into public.quotations(quotation_code,version,client_id,project_id,title,status,issue_date,valid_until,discount_percent,notes,terms,created_by,is_current,payment_schedule)
  values(v_quotation_code,1,v_client_id,v_project_id,pg_catalog.btrim(p_quotation->>'title'),
    'ciorna',current_date,nullif(p_quotation->>'valid_until','')::date,
    coalesce(nullif(p_quotation->>'discount_percent','')::numeric,0),
    nullif(p_quotation->>'notes',''),nullif(p_quotation->>'terms',''),v_uid,true,
    coalesce(p_quotation->'payment_schedule','[]'::jsonb))
  returning id into v_quotation_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if pg_catalog.btrim(coalesce(v_item->>'name',''))='' then raise exception 'Există o poziție fără denumire.'; end if;
    if coalesce(nullif(v_item->>'quantity','')::numeric,0)<=0 then raise exception 'Cantitatea trebuie să fie mai mare decât zero.'; end if;
    if coalesce(nullif(v_item->>'unit_price','')::numeric,0)<0 then raise exception 'Prețul unitar nu poate fi negativ.'; end if;
    insert into public.quotation_items(quotation_id,item_type,name,description,quantity,unit,unit_price,discount_percent,position)
    values(v_quotation_id,coalesce(nullif(v_item->>'item_type',''),'lucrare'),
      pg_catalog.btrim(v_item->>'name'),nullif(v_item->>'description',''),
      (v_item->>'quantity')::numeric,coalesce(nullif(v_item->>'unit',''),'buc'),
      (v_item->>'unit_price')::numeric,coalesce(nullif(v_item->>'discount_percent','')::numeric,0),
      coalesce(nullif(v_item->>'position','')::integer,0));
  end loop;

  return jsonb_build_object('success',true,'client_id',v_client_id,'project_id',v_project_id,
    'quotation_id',v_quotation_id,'client_code',(select client_code from public.clients where id=v_client_id),
    'project_code',v_project_code,'quotation_code',v_quotation_code,'created_by',v_uid);
end;
$function$;

revoke all on function public.valmex_create_manual_offer(jsonb,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.valmex_create_manual_offer(jsonb,jsonb,jsonb,jsonb) to authenticated;
