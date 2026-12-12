-- Administrator-only deletion of VALMEX warranty certificates.
-- Keep the full certificate snapshot in warranty_audit after the live row is removed.

alter table public.warranty_audit
  alter column warranty_id drop not null;

alter table public.warranty_audit
  drop constraint if exists warranty_audit_action_check;

alter table public.warranty_audit
  add constraint warranty_audit_action_check
  check (action in ('issued','cancelled','deleted'));

alter table public.warranty_audit
  drop constraint if exists warranty_audit_warranty_id_fkey;

alter table public.warranty_audit
  add constraint warranty_audit_warranty_id_fkey
  foreign key (warranty_id) references public.warranties(id) on delete set null;

create or replace function public.valmex_block_issued_warranty_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if TG_OP = 'DELETE' then
    if old.issued_at is not null
       and current_setting('app.valmex_warranty_delete', true) is distinct from 'on' then
      raise exception 'Certificatul emis poate fi șters numai prin procedura administrativă VALMEX.';
    end if;
    return old;
  end if;

  if old.issued_at is not null
     and current_setting('app.valmex_warranty_cancel', true) is distinct from 'on' then
    if old.acceptance_document_id is not null
       and new.acceptance_document_id is null
       and (to_jsonb(new) - 'acceptance_document_id') = (to_jsonb(old) - 'acceptance_document_id') then
      return new;
    end if;
    raise exception 'Certificatul emis este imuabil. Modificarea directă nu este permisă.';
  end if;
  return new;
end;
$function$;

create or replace function public.valmex_delete_warranty(
  p_warranty_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_row public.warranties%rowtype;
begin
  if auth.uid() is null or public.current_user_role() <> 'administrator' then
    raise exception 'Numai administratorul poate șterge certificatele de garanție.';
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Motivul ștergerii este obligatoriu.';
  end if;

  select * into v_row
  from public.warranties
  where id = p_warranty_id
  for update;

  if not found then
    raise exception 'Certificatul de garanție nu a fost găsit.';
  end if;

  insert into public.warranty_audit(warranty_id, action, actor_id, reason, snapshot)
  values (v_row.id, 'deleted', auth.uid(), trim(p_reason), to_jsonb(v_row));

  delete from public.documents d
  where d.project_id = v_row.project_id
    and d.category = 'garantie'
    and (
      d.metadata ->> 'warranty_id' = v_row.id::text
      or d.document_number = v_row.warranty_code
      or d.file_name = v_row.warranty_code || '.pdf'
    );

  perform set_config('app.valmex_warranty_delete', 'on', true);
  delete from public.warranties where id = v_row.id;

  return jsonb_build_object(
    'deleted', true,
    'warranty_id', v_row.id,
    'warranty_code', v_row.warranty_code,
    'project_id', v_row.project_id
  );
end;
$function$;

revoke all on function public.valmex_delete_warranty(uuid, text) from public, anon;
grant execute on function public.valmex_delete_warranty(uuid, text) to authenticated;
