CREATE OR REPLACE FUNCTION public.valmex_create_manual_offer(p_client jsonb, p_project jsonb, p_quotation jsonb, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid:=auth.uid(); v_role text; v_phone text; v_client_id uuid; v_existing_client_id uuid; v_force_new boolean:=false; v_project_id uuid; v_quotation_id uuid;
  v_client_code text; v_project_code text; v_quotation_code text; v_next bigint; v_count integer; v_item jsonb; v_client_created boolean:=false;
begin
  if v_uid is null then raise exception 'Utilizator neautentificat.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_uid and p.active=true;
  if v_role is null or v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee') then raise exception 'Rolul contului nu permite crearea ofertelor.'; end if;
  if not public.has_crm_permission('quotes.create') then raise exception 'Nu ai permisiunea quotes.create.'; end if;
  if jsonb_typeof(coalesce(p_items,'null'))<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>100 then raise exception 'Oferta trebuie să conțină între 1 și 100 de poziții.'; end if;
  if pg_catalog.octet_length(coalesce(p_client,'{}')::text)+pg_catalog.octet_length(coalesce(p_project,'{}')::text)+pg_catalog.octet_length(coalesce(p_quotation,'{}')::text)+pg_catalog.octet_length(p_items::text)>1048576 then raise exception 'Datele ofertei depășesc limita permisă.'; end if;
  v_phone:=pg_catalog.regexp_replace(coalesce(p_client->>'phone',''),'[^0-9]','','g');
  if pg_catalog.length(v_phone)<8 then raise exception 'Numărul de telefon nu este valid.'; end if;
  if pg_catalog.btrim(coalesce(p_client->>'first_name',''))='' or pg_catalog.btrim(coalesce(p_client->>'last_name',''))='' then raise exception 'Numele și prenumele clientului sunt obligatorii.'; end if;
  if pg_catalog.btrim(coalesce(p_quotation->>'title',''))='' then raise exception 'Titlul ofertei este obligatoriu.'; end if;
  v_existing_client_id := nullif(p_client->>'existing_client_id','')::uuid;
  v_force_new := coalesce(nullif(p_client->>'force_create_new','')::boolean,false);
  IF v_existing_client_id IS NOT NULL THEN
    SELECT c.id INTO v_client_id FROM public.clients c
    WHERE c.id = v_existing_client_id AND c.deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Clientul selectat nu mai este activ. Reîncarcă și verifică din nou.'; END IF;
  ELSIF NOT v_force_new THEN
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone,0));
    select count(*) into v_count from public.clients c
    where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8)=pg_catalog.right(v_phone,8)
      and c.deleted_at is null;
    if v_count>1 then raise exception 'Există mai mulți clienți activi cu acest număr. Selectează fișa corectă.'; end if;
    select c.id into v_client_id from public.clients c
    where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8)=pg_catalog.right(v_phone,8)
      and c.deleted_at is null order by c.created_at asc limit 1;
    if v_client_id is null and exists(
      select 1 from public.clients c
      where pg_catalog.right(pg_catalog.regexp_replace(c.phone,'[^0-9]','','g'),8)=pg_catalog.right(v_phone,8)
        and c.deleted_at is not null
    ) then
      raise exception 'Există un client arhivat cu acest număr. Restaurează fișa din Coș sau verifică înainte de a crea alta.';
    end if;
  END IF;
  if v_client_id is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-client-code',0));
    select coalesce(max(substring(client_code from '([0-9]+)$')::bigint),0)+1
      into v_next from public.clients where client_code ~ '^VMX-C-[0-9]+$';
    v_client_code:='VMX-C-'||lpad(v_next::text,4,'0');
    insert into public.clients(client_code,first_name,last_name,phone,email,locality,address,work_type,source,created_by,assigned_to)
    values(v_client_code,pg_catalog.btrim(p_client->>'first_name'),pg_catalog.btrim(p_client->>'last_name'),
      p_client->>'phone',nullif(p_client->>'email',''),nullif(p_client->>'locality',''),
      nullif(p_client->>'address',''),nullif(p_client->>'work_type',''),'Ofertă manuală',v_uid,v_uid)
    returning id into v_client_id;
    v_client_created:=true;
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
  select coalesce(max(substring(project_code from '([0-9]+)$')::bigint),0)+1 into v_next from public.projects where project_code ~ '^VMX-P-[0-9]+$';
  v_project_code:='VMX-P-'||lpad(v_next::text,4,'0');
  insert into public.projects(project_code,client_id,title,work_type,address,manager_id,created_by,source_origin)
  values(v_project_code,v_client_id,coalesce(nullif(p_project->>'title',''),p_quotation->>'title'),coalesce(nullif(p_project->>'work_type',''),nullif(p_client->>'work_type',''),'acoperis'),coalesce(nullif(p_project->>'address',''),nullif(p_client->>'address',''),nullif(p_client->>'locality','')),v_uid,v_uid,'manual_quotation')
  returning id into v_project_id;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-quotation-code',0));
  select coalesce(max(substring(quotation_code from '([0-9]+)$')::bigint),0)+1 into v_next from public.quotations where quotation_code ~ '^VMX-O-[0-9]+$';
  v_quotation_code:='VMX-O-'||lpad(v_next::text,4,'0');
  insert into public.quotations(quotation_code,version,client_id,project_id,title,status,issue_date,valid_until,discount_percent,notes,terms,created_by,is_current,payment_schedule)
  values(v_quotation_code,1,v_client_id,v_project_id,pg_catalog.btrim(p_quotation->>'title'),'ciorna',current_date,nullif(p_quotation->>'valid_until','')::date,coalesce(nullif(p_quotation->>'discount_percent','')::numeric,0),nullif(p_quotation->>'notes',''),nullif(p_quotation->>'terms',''),v_uid,true,coalesce(p_quotation->'payment_schedule','[]'::jsonb))
  returning id into v_quotation_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    if pg_catalog.btrim(coalesce(v_item->>'name',''))='' then raise exception 'Există o poziție fără denumire.'; end if;
    if coalesce(nullif(v_item->>'quantity','')::numeric,0)<=0 then raise exception 'Cantitatea trebuie să fie mai mare decât zero.'; end if;
    if coalesce(nullif(v_item->>'unit_price','')::numeric,0)<0 then raise exception 'Prețul unitar nu poate fi negativ.'; end if;
    insert into public.quotation_items(quotation_id,item_type,name,description,quantity,unit,unit_price,discount_percent,position)
    values(v_quotation_id,coalesce(nullif(v_item->>'item_type',''),'lucrare'),pg_catalog.btrim(v_item->>'name'),nullif(v_item->>'description',''),(v_item->>'quantity')::numeric,coalesce(nullif(v_item->>'unit',''),'buc'),(v_item->>'unit_price')::numeric,coalesce(nullif(v_item->>'discount_percent','')::numeric,0),coalesce(nullif(v_item->>'position','')::integer,0));
  end loop;
  return jsonb_build_object('success',true,'client_id',v_client_id,'created_client',v_client_created,'project_id',v_project_id,'quotation_id',v_quotation_id,'client_code',(select client_code from public.clients where id=v_client_id),'project_code',v_project_code,'quotation_code',v_quotation_code,'created_by',v_uid);
end;
$function$;

CREATE OR REPLACE FUNCTION public.valmex_live_save_offer_legacy(p_client jsonb, p_project jsonb, p_measurement jsonb, p_quotation jsonb, p_items jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_uid uuid;
    v_role text;
    v_phone text;
    v_client_id uuid;
    v_existing_client_id uuid;
    v_force_new boolean := false;
    v_project_id uuid;
    v_measurement_id uuid;
    v_quotation_id uuid;
    v_client_code text;
    v_project_code text;
    v_measurement_code text;
    v_quotation_code text;
    v_count integer;
    v_next bigint;
    v_item jsonb;
    v_first text;
    v_last text;
BEGIN
    -- 1. Verificarea utilizatorului
    v_uid := auth.uid();

    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Utilizator neautentificat.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_uid
      AND p.active = true;

    IF NOT public.has_crm_permission('calculator.access') THEN
        RAISE EXCEPTION 'Nu ai permisiunea calculator.access.';
    END IF;

    IF NOT public.has_crm_permission('quotes.create') THEN
        RAISE EXCEPTION 'Nu ai permisiunea quotes.create.';
    END IF;

    IF v_role IS NULL OR v_role NOT IN (
        'administrator',
        'vanzari',
        'masuratori',
        'montaj',
        'responsabil_santier',
        'employee'
    ) THEN
        RAISE EXCEPTION 'Acces interzis sau cont inactiv.';
    END IF;

    -- 2. Validarea datelor clientului
    v_phone := regexp_replace(
        coalesce(p_client->>'phone', ''),
        '[^0-9]', '', 'g'
    );

    IF length(v_phone) < 8 THEN
        RAISE EXCEPTION 'Numărul de telefon nu este valid.';
    END IF;

    v_first := trim(coalesce(p_client->>'first_name', ''));
    v_last := trim(coalesce(p_client->>'last_name', ''));

    IF v_first = '' OR v_last = '' THEN
        RAISE EXCEPTION 'Numele și prenumele sunt obligatorii.';
    END IF;

    IF jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'Pozițiile ofertei trebuie să fie o listă.';
    END IF;

    -- 3. Blocare pentru evitarea dublurilor simultane
    v_existing_client_id := nullif(p_client->>'existing_client_id','')::uuid;
    v_force_new := coalesce(nullif(p_client->>'force_create_new','')::boolean,false);
    IF v_existing_client_id IS NOT NULL THEN
        SELECT c.id INTO v_client_id FROM public.clients c
        WHERE c.id = v_existing_client_id AND c.deleted_at IS NULL FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Clientul selectat nu mai este activ. Reîncarcă și verifică din nou.'; END IF;
    ELSIF NOT v_force_new THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_phone, 0));
        SELECT count(*) INTO v_count FROM public.clients c
        WHERE regexp_replace(c.phone, '[^0-9]', '', 'g') = v_phone AND c.deleted_at IS NULL;
        IF v_count > 1 THEN RAISE EXCEPTION 'Există mai mulți clienți activi cu acest număr. Selectează fișa corectă.'; END IF;
        SELECT c.id INTO v_client_id FROM public.clients c
        WHERE regexp_replace(c.phone, '[^0-9]', '', 'g') = v_phone AND c.deleted_at IS NULL
        ORDER BY c.created_at ASC LIMIT 1;
        IF v_client_id IS NULL AND EXISTS (
            SELECT 1 FROM public.clients c
            WHERE regexp_replace(c.phone, '[^0-9]', '', 'g') = v_phone AND c.deleted_at IS NOT NULL
        ) THEN
            RAISE EXCEPTION 'Există un client arhivat cu acest număr. Restaurează fișa din Coș sau verifică înainte de a crea alta.';
        END IF;
    END IF;
    IF v_client_id IS NULL THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-client-code', 0));
        SELECT coalesce(max(substring(client_code FROM '([0-9]+)$')::bigint), 0) + 1
        INTO v_next FROM public.clients WHERE client_code ~ '^VMX-C-[0-9]+$';
        v_client_code := 'VMX-C-' || lpad(v_next::text, 4, '0');
        INSERT INTO public.clients (
            client_code, first_name, last_name, phone, email, region, locality,
            address, work_type, source, created_by, assigned_to
        ) VALUES (
            v_client_code, v_first, v_last, p_client->>'phone',
            nullif(p_client->>'email', ''), nullif(p_client->>'region', ''),
            nullif(p_client->>'locality', ''), nullif(p_client->>'address', ''),
            nullif(p_client->>'work_type', ''), 'VALMEX LIVE', v_uid, v_uid
        ) RETURNING id INTO v_client_id;
    ELSE
        UPDATE public.clients SET
            email = coalesce(nullif(p_client->>'email', ''), email),
            locality = coalesce(nullif(p_client->>'locality', ''), locality),
            address = coalesce(nullif(p_client->>'address', ''), address),
            work_type = coalesce(nullif(p_client->>'work_type', ''), work_type),
            updated_at = now()
        WHERE id = v_client_id;
    END IF;

    -- 5. Generare cod proiect
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('valmex-project-code', 0)
    );

    SELECT coalesce(
        max(substring(project_code FROM '([0-9]+)$')::bigint),
        0
    ) + 1
    INTO v_next
    FROM public.projects
    WHERE project_code ~ '^VMX-P-[0-9]+$';

    v_project_code := 'VMX-P-' || lpad(v_next::text, 4, '0');

    INSERT INTO public.projects (
        project_code,
        client_id,
        title,
        work_type,
        address,
        manager_id,
        created_by
    )
    VALUES (
        v_project_code,
        v_client_id,
        coalesce(nullif(p_project->>'title', ''), 'Lucrare VALMEX'),
        coalesce(
            nullif(p_project->>'work_type', ''),
            nullif(p_client->>'work_type', ''),
            'acoperis'
        ),
        nullif(p_project->>'address', ''),
        v_uid,
        v_uid
    )
    RETURNING id INTO v_project_id;

    -- 6. Generare cod măsurătoare
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('valmex-measurement-code', 0)
    );

    SELECT coalesce(max(measurement_code::bigint), 0) + 1
    INTO v_next
    FROM public.measurements
    WHERE measurement_code ~ '^[0-9]+$';

    v_measurement_code := lpad(v_next::text, 3, '0');

    INSERT INTO public.measurements (
        client_id,
        project_id,
        measurement_code,
        work_type,
        length_m,
        width_m,
        height_m,
        area_m2,
        slope_degrees,
        technical_details,
        notes,
        measured_by
    )
    VALUES (
        v_client_id,
        v_project_id,
        v_measurement_code,
        coalesce(
            nullif(p_measurement->>'work_type', ''),
            'acoperis'
        ),
        nullif(p_measurement->>'length_m', '')::numeric,
        nullif(p_measurement->>'width_m', '')::numeric,
        nullif(p_measurement->>'height_m', '')::numeric,
        nullif(p_measurement->>'area_m2', '')::numeric,
        nullif(p_measurement->>'slope_degrees', '')::numeric,
        coalesce(p_measurement->'technical_details', '{}'::jsonb),
        nullif(p_measurement->>'notes', ''),
        v_uid
    )
    RETURNING id INTO v_measurement_id;

    -- 7. Generare cod ofertă
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('valmex-quotation-code', 0)
    );

    SELECT coalesce(
        max(substring(quotation_code FROM '([0-9]+)$')::bigint),
        0
    ) + 1
    INTO v_next
    FROM public.quotations
    WHERE quotation_code ~ '^VMX-O-[0-9]+$';

    v_quotation_code := 'VMX-O-' || lpad(v_next::text, 4, '0');

    INSERT INTO public.quotations (
        quotation_code,
        version,
        client_id,
        project_id,
        title,
        status,
        valid_until,
        discount_percent,
        notes,
        terms,
        created_by,
        is_current
    )
    VALUES (
        v_quotation_code,
        1,
        v_client_id,
        v_project_id,
        coalesce(nullif(p_quotation->>'title', ''), 'Ofertă VALMEX'),
        coalesce(nullif(p_quotation->>'status', ''), 'ciorna'),
        nullif(p_quotation->>'valid_until', '')::date,
        coalesce(nullif(p_quotation->>'discount_percent', '')::numeric, 0),
        nullif(p_quotation->>'notes', ''),
        nullif(p_quotation->>'terms', ''),
        v_uid,
        true
    )
    RETURNING id INTO v_quotation_id;

    -- 8. Salvarea pozițiilor ofertei
    FOR v_item IN
        SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        IF coalesce(trim(v_item->>'name'), '') = '' THEN
            RAISE EXCEPTION 'Există o poziție fără denumire.';
        END IF;

        INSERT INTO public.quotation_items (
            quotation_id,
            item_type,
            name,
            description,
            quantity,
            unit,
            unit_price,
            discount_percent,
            position
        )
        VALUES (
            v_quotation_id,
            coalesce(nullif(v_item->>'item_type', ''), 'lucrare'),
            v_item->>'name',
            nullif(v_item->>'description', ''),
            coalesce(nullif(v_item->>'quantity', '')::numeric, 1),
            coalesce(nullif(v_item->>'unit', ''), 'buc'),
            coalesce(nullif(v_item->>'unit_price', '')::numeric, 0),
            coalesce(nullif(v_item->>'discount_percent', '')::numeric, 0),
            coalesce(nullif(v_item->>'position', '')::integer, 0)
        );
    END LOOP;

    -- 9. Returnarea identificatorilor
    RETURN jsonb_build_object(
        'success', true,
        'client_id', v_client_id,
        'project_id', v_project_id,
        'measurement_id', v_measurement_id,
        'quotation_id', v_quotation_id,
        'client_code', (
            SELECT client_code FROM public.clients WHERE id = v_client_id
        ),
        'project_code', v_project_code,
        'measurement_code', v_measurement_code,
        'quotation_code', v_quotation_code,
        'created_by', v_uid
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.valmex_convert_chat_intake_to_offer(p_intake_id uuid, p_staff_id uuid, p_client_id uuid DEFAULT NULL::uuid, p_create_new boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_intake public.chat_offer_intakes%rowtype; v_data jsonb; v_client public.clients%rowtype;
 v_project public.projects%rowtype; v_quote public.quotations%rowtype;
 v_phone text; v_first text; v_last text; v_name text; v_next bigint;
 v_area numeric; v_price numeric; v_total numeric; v_length numeric; v_width numeric;
 v_pitch numeric; v_slopes numeric; v_eave numeric; v_work text; v_material text;
 v_measurement_id uuid; v_quote_id uuid; v_project_id uuid; v_client_id uuid; v_already boolean:=false;
begin
 if p_staff_id is null then raise exception 'Utilizator neautentificat.'; end if;
 select * into v_intake from public.chat_offer_intakes where id=p_intake_id for update;
 if not found then raise exception 'Solicitarea din chat nu a fost găsită.'; end if;
 v_data:=coalesce(v_intake.extracted_data,'{}'::jsonb);
 if v_intake.status='convertita' and v_data ? 'converted_quotation_id'
   and exists(select 1 from public.quotations where id=(v_data->>'converted_quotation_id')::uuid) then
  v_quote_id:=(v_data->>'converted_quotation_id')::uuid;
  v_project_id:=nullif(v_data->>'converted_project_id','')::uuid;
  v_client_id:=nullif(v_data->>'converted_client_id','')::uuid;
  v_already:=true;
 else
  v_phone:=regexp_replace(coalesce(v_data->>'phone',''),'[^0-9]','','g');
  if length(v_phone)<8 then raise exception 'Completează un număr de telefon valid înainte de creare ofertă.'; end if;
  v_name:=trim(coalesce(v_data->>'client_name',''));
  if v_name='' then raise exception 'Completează numele clientului înainte de creare ofertă.'; end if;
  v_first:=split_part(v_name,' ',1); v_last:=nullif(trim(substr(v_name,length(v_first)+1)),'');
  if v_last is null then v_last:='—'; end if;
  v_work:=coalesce(nullif(trim(v_data->>'work_type'),''),'Lucrare solicitată');
  v_material:=case when jsonb_typeof(v_data->'materials')='array' then
    (select string_agg(value #>> '{}',', ') from jsonb_array_elements(v_data->'materials')) else null end;
  v_area:=nullif(replace(regexp_replace(coalesce(v_data->>'area',''),'[^0-9,.]','','g'),',','.'),'')::numeric;
  if v_area is null or v_area<=0 then
   v_area:=nullif(replace(regexp_replace(coalesce(v_data->>'requested_area',''),'[^0-9,.]','','g'),',','.'),'')::numeric;
  end if;
  v_price:=nullif(v_data->>'estimated_price_m2','')::numeric;
  v_total:=nullif(v_data->>'estimated_total_mdl','')::numeric;
  v_length:=nullif(split_part(replace(regexp_replace(coalesce(v_data->>'dimensions',''), '[^0-9,\.×xX ]','','g'),',','.'),'×',1),'')::numeric;
  v_width:=nullif(split_part(replace(regexp_replace(coalesce(v_data->>'dimensions',''), '[^0-9,\.×xX ]','','g'),',','.'),'×',2),'')::numeric;
  if v_width is null then
   v_length:=nullif(split_part(replace(regexp_replace(coalesce(v_data->>'dimensions',''), '[^0-9,\.×xX ]','','g'),',','.'),'x',1),'')::numeric;
   v_width:=nullif(split_part(replace(regexp_replace(coalesce(v_data->>'dimensions',''), '[^0-9,\.×xX ]','','g'),',','.'),'x',2),'')::numeric;
  end if;
  v_pitch:=nullif(v_data->>'pitch_degrees','')::numeric;
  v_slopes:=nullif(v_data->>'slopes','')::numeric;
  v_eave:=nullif(v_data->>'eave_m','')::numeric;
  if p_client_id is not null then
   select * into v_client from public.clients c where c.id=p_client_id and c.deleted_at is null for update;
   if not found then raise exception 'Clientul selectat nu mai este activ. Reîncarcă și verifică din nou.'; end if;
  elsif not p_create_new then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-chat-client:'||v_phone,0));
   select * into v_client from public.clients c
   where regexp_replace(c.phone,'[^0-9]','','g')=v_phone and c.deleted_at is null
   order by c.created_at asc limit 1;
   if not found and exists(
     select 1 from public.clients c
     where regexp_replace(c.phone,'[^0-9]','','g')=v_phone and c.deleted_at is not null
   ) then
     raise exception 'Există un client arhivat cu acest număr. Restaurează fișa din Coș sau verifică înainte de a crea alta.';
   end if;
  end if;

  if v_client.id is null then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-client-code',0));
   select coalesce(max(substring(client_code from '([0-9]+)$')::bigint),0)+1 into v_next
   from public.clients where client_code ~ '^VMX-C-[0-9]+$';
   insert into public.clients(client_code,first_name,last_name,phone,email,locality,work_type,source,created_by,assigned_to)
   values('VMX-C-'||lpad(v_next::text,4,'0'),v_first,v_last,coalesce(v_data->>'phone',''),
    nullif(v_data->>'email',''),nullif(v_data->>'locality',''),v_work,'Chat VALMEX',p_staff_id,p_staff_id)
   returning * into v_client;
  else
   update public.clients set email=coalesce(nullif(email,''),nullif(v_data->>'email','')),
    locality=coalesce(nullif(locality,''),nullif(v_data->>'locality','')),
    work_type=coalesce(nullif(work_type,''),v_work),updated_at=now()
    where id=v_client.id returning * into v_client;
  end if;
  v_client_id:=v_client.id;
  v_project_id:=nullif(v_data->>'converted_project_id','')::uuid;
  if v_project_id is not null then
   select * into v_project from public.projects where id=v_project_id and client_id=v_client_id;
   if not found then v_project_id:=null; end if;
  end if;
  if v_project_id is null then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-project-code',0));
   select coalesce(max(substring(project_code from '([0-9]+)$')::bigint),0)+1 into v_next from public.projects where project_code ~ '^VMX-P-[0-9]+$';
   insert into public.projects(project_code,client_id,title,work_type,address,manager_id,created_by,source_origin)
   values('VMX-P-'||lpad(v_next::text,4,'0'),v_client_id,coalesce(nullif(v_work,''),'Lucrare solicitată'),lower(v_work),
    nullif(v_data->>'locality',''),p_staff_id,p_staff_id,'chat_offer_intake') returning * into v_project;
   v_project_id:=v_project.id;
  end if;
  if v_area is not null or v_length is not null or v_width is not null then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-measurement-code',0));
   select coalesce(max(measurement_code::bigint),0)+1 into v_next from public.measurements where measurement_code ~ '^[0-9]+$';
   insert into public.measurements(client_id,project_id,measurement_code,work_type,length_m,width_m,area_m2,slope_degrees,technical_details,notes,measured_by)
   values(v_client_id,v_project_id,lpad(v_next::text,3,'0'),lower(v_work),v_length,v_width,v_area,v_pitch,
    jsonb_build_object('source','Chat VALMEX','extracted_data',v_data,'slopes',v_slopes,'eave_m',v_eave),
    'Date preluate din solicitarea Chat VALMEX.',p_staff_id) returning id into v_measurement_id;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('valmex-quotation-code',0));
  select coalesce(max(substring(quotation_code from '([0-9]+)$')::bigint),0)+1 into v_next from public.quotations where quotation_code ~ '^VMX-O-[0-9]+$';
  insert into public.quotations(quotation_code,version,client_id,project_id,title,status,discount_percent,notes,created_by,is_current)
  values('VMX-O-'||lpad(v_next::text,4,'0'),1,v_client_id,v_project_id,
   'Ofertă '||v_work||' – '||v_client.first_name||' '||v_client.last_name,'ciorna',0,
   'Creată din solicitarea Chat VALMEX. Datele și estimarea trebuie verificate înainte de transmiterea către client.',p_staff_id,true)
   returning * into v_quote;
  v_quote_id:=v_quote.id;
  if v_area is not null and v_area>0 and v_price is not null and v_price>0 then
   insert into public.quotation_items(quotation_id,item_type,name,description,quantity,unit,unit_price,discount_percent,position)
   values(v_quote_id,'lucrare',v_work||' – estimare preluată din chat',
    concat_ws(' · ',nullif(v_material,''),nullif(v_data->>'dimensions',''),
     case when v_slopes is not null then v_slopes::text||' ape' end,
     case when v_pitch is not null then v_pitch::text||'° înclinație' end),
    v_area,'m²',v_price,0,0);
  elsif v_total is not null and v_total>0 then
   insert into public.quotation_items(quotation_id,item_type,name,description,quantity,unit,unit_price,discount_percent,position)
   values(v_quote_id,'lucrare',v_work||' – estimare preluată din chat',
    'Valoare totală indicată în solicitare; verificați cantitatea și structura înainte de transmitere.',1,'serviciu',v_total,0,0);
  end if;
  update public.chat_conversations set client_id=v_client_id,project_id=v_project_id where id=v_intake.conversation_id;
  update public.chat_offer_intakes set status='convertita',updated_at=now(),
   extracted_data=v_data||jsonb_build_object('converted_client_id',v_client_id,'converted_project_id',v_project_id,
    'converted_quotation_id',v_quote_id,'converted_at',now(),'converted_by',p_staff_id) where id=v_intake.id;
 end if;
 return jsonb_build_object('success',true,'already_converted',v_already,'client_id',v_client_id,'project_id',v_project_id,
  'quotation_id',v_quote_id,'quotation_code',(select quotation_code from public.quotations where id=v_quote_id));
end;
$function$;

REVOKE ALL ON FUNCTION public.valmex_convert_chat_intake_to_offer(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_convert_chat_intake_to_offer(uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.valmex_convert_chat_intake_to_offer(uuid,uuid,uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valmex_convert_chat_intake_to_offer(uuid,uuid,uuid,boolean) TO service_role;
