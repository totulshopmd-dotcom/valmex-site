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
         old.deleted_at is not null
         and new.deleted_at is null
         and old.archived_is_current is true
         and new.is_current is true
       ) then
      raise exception 'O versiune istorică nu poate deveni versiunea curentă decât prin restaurarea autorizată din Coș.';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists valmex_guard_quotation_history_update on public.quotations;
create trigger valmex_guard_quotation_history_update
before update on public.quotations
for each row execute function public.valmex_guard_quotation_history_update();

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
