-- Prevent edits to historical quotation versions and their line items.
-- Archival/restoration metadata remains mutable so the existing Trash workflow
-- can archive and restore the complete version chain.
begin;

create or replace function public.valmex_guard_quotation_history_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if old.is_current is false then
    if row(
      new.quotation_code,
      new.version,
      new.client_id,
      new.project_id,
      new.title,
      new.status,
      new.issue_date,
      new.valid_until,
      new.discount_percent,
      new.notes,
      new.terms,
      new.payment_schedule,
      new.created_by,
      new.is_starred
    ) is distinct from row(
      old.quotation_code,
      old.version,
      old.client_id,
      old.project_id,
      old.title,
      old.status,
      old.issue_date,
      old.valid_until,
      old.discount_percent,
      old.notes,
      old.terms,
      old.payment_schedule,
      old.created_by,
      old.is_starred
    ) then
      raise exception 'Versiunile istorice ale ofertelor sunt doar pentru consultare. Creează o versiune nouă pentru modificări.';
    end if;

    if new.is_current is distinct from old.is_current
       and not (
         new.is_current is true
         and (
           (
             old.deleted_at is not null
             and new.deleted_at is null
             and old.archived_is_current is true
           )
           or (
             old.deleted_at is null
             and new.deleted_at is null
             and current_user = 'postgres'
             and not exists (
               select 1 from public.quotations active_q
               where active_q.client_id = old.client_id
                 and active_q.quotation_code = old.quotation_code
                 and active_q.id <> old.id
                 and active_q.deleted_at is null
                 and active_q.is_current is true
             )
           )
         )
       ) then
      raise exception 'O versiune istorică poate redeveni actuală numai prin restaurare autorizată sau recuperarea unei recalculări eșuate.';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists valmex_guard_quotation_history_update on public.quotations;
create trigger valmex_guard_quotation_history_update
before update on public.quotations
for each row execute function public.valmex_guard_quotation_history_update();

create or replace function public.valmex_rollback_incomplete_quotation_revision(
  p_new_quotation_id uuid,
  p_previous_quotation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_previous public.quotations%rowtype;
  v_new public.quotations%rowtype;
  v_new_found boolean := false;
  v_deleted integer := 0;
begin
  if v_uid is null then
    raise exception 'Autentificare necesară.' using errcode = '42501';
  end if;

  v_role := public.current_user_role();
  if v_role not in ('administrator','vanzari','masuratori','montaj','responsabil_santier','employee')
     or not public.has_crm_permission('quotes.create') then
    raise exception 'Nu ai permisiunea de a recupera versiunea ofertei.' using errcode = '42501';
  end if;

  select * into v_previous
  from public.quotations
  where id = p_previous_quotation_id
    and deleted_at is null
    and is_current = false
  for update;

  if not found then
    raise exception 'Versiunea anterioară nu mai este disponibilă pentru recuperare.';
  end if;

  if v_role <> 'administrator' and v_previous.created_by <> v_uid then
    raise exception 'Poți recupera doar ofertele create de tine.' using errcode = '42501';
  end if;

  if p_new_quotation_id is not null then
    select * into v_new
    from public.quotations
    where id = p_new_quotation_id
    for update;

    if found then
      v_new_found := true;
      if v_new.deleted_at is not null
         or v_new.is_current is not true
         or v_new.client_id is distinct from v_previous.client_id
         or v_new.quotation_code is distinct from v_previous.quotation_code
         or v_new.version <> v_previous.version + 1 then
        raise exception 'Versiunea nouă nu corespunde versiunii anterioare. Recuperarea a fost oprită.';
      end if;

      if v_role <> 'administrator' and v_new.created_by <> v_uid then
        raise exception 'Nu poți șterge o versiune creată de alt utilizator.' using errcode = '42501';
      end if;

      if exists(select 1 from public.contracts c where c.quotation_id = v_new.id)
         or exists(select 1 from public.crm_reminders r where r.quotation_id = v_new.id)
         or exists(select 1 from public.quotation_comments c where c.quotation_id = v_new.id)
         or exists(select 1 from public.quotation_refusals r where r.quotation_id = v_new.id)
         or exists(
           select 1 from public.quotation_transmissions t
           where t.quotation_id = v_new.id and t.status = 'sent_confirmed'
         ) then
        raise exception 'Versiunea nouă are deja înregistrări comerciale asociate și nu poate fi eliminată automat.';
      end if;

      -- Remove only the client PDF records generated for this incomplete
      -- version. The caller removes the matching storage object first.
      delete from public.documents d
      where d.category = 'oferta_client'
        and d.metadata->>'quotation_id' = v_new.id::text
        and (d.uploaded_by = v_uid or v_role = 'administrator');

      delete from public.quotation_transmissions t
      where t.quotation_id = v_new.id
        and t.status = 'link_opened';

      delete from public.quotation_items
      where quotation_id = v_new.id;

      delete from public.quotations
      where id = v_new.id;
      get diagnostics v_deleted = row_count;

      if v_deleted <> 1 then
        raise exception 'Versiunea incompletă nu a putut fi eliminată.';
      end if;
    end if;
  end if;

  if exists(
    select 1 from public.quotations active_q
    where active_q.client_id = v_previous.client_id
      and active_q.quotation_code = v_previous.quotation_code
      and active_q.id <> v_previous.id
      and active_q.deleted_at is null
      and active_q.is_current is true
  ) then
    raise exception 'Există deja o versiune actuală a ofertei. Recuperarea a fost oprită.';
  end if;

  update public.quotations
  set is_current = true,
      updated_at = now()
  where id = v_previous.id
    and is_current = false
    and deleted_at is null;

  if not found then
    raise exception 'Versiunea anterioară nu a putut fi reactivată.';
  end if;

  return jsonb_build_object(
    'success',true,
    'restored_quotation_id',v_previous.id,
    'removed_incomplete_quotation_id',case when v_new_found then p_new_quotation_id else null end
  );
end;
$function$;

revoke all on function public.valmex_rollback_incomplete_quotation_revision(uuid,uuid) from public,anon;
grant execute on function public.valmex_rollback_incomplete_quotation_revision(uuid,uuid) to authenticated;

create or replace function public.valmex_guard_quotation_item_version()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_current boolean;
  v_deleted_at timestamptz;
begin
  if tg_op = 'DELETE' then
    select q.is_current,q.deleted_at
    into v_current,v_deleted_at
    from public.quotations q
    where q.id = old.quotation_id;

    -- A missing/deleted parent is allowed for a permanent purge. An active
    -- historical version, however, must retain its original line items.
    if found and v_deleted_at is null and v_current is false then
      raise exception 'Pozițiile unei versiuni istorice nu pot fi șterse.';
    end if;

    return old;
  end if;

  select q.is_current,q.deleted_at
  into v_current,v_deleted_at
  from public.quotations q
  where q.id = new.quotation_id;

  if not found or v_deleted_at is not null or v_current is distinct from true then
    raise exception 'Pozițiile pot fi adăugate sau modificate numai în versiunea curentă a unei oferte active.';
  end if;

  if tg_op = 'UPDATE' and old.quotation_id is distinct from new.quotation_id then
    select q.is_current,q.deleted_at
    into v_current,v_deleted_at
    from public.quotations q
    where q.id = old.quotation_id;

    if found and (v_deleted_at is not null or v_current is distinct from true) then
      raise exception 'Pozițiile unei versiuni istorice nu pot fi mutate.';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists valmex_guard_quotation_item_version on public.quotation_items;
create trigger valmex_guard_quotation_item_version
before insert or update or delete on public.quotation_items
for each row execute function public.valmex_guard_quotation_item_version();

commit;
