alter table public.warranties
  drop constraint if exists warranties_acceptance_document_id_fkey;

alter table public.warranties
  add constraint warranties_acceptance_document_id_fkey
  foreign key (acceptance_document_id)
  references public.documents(id)
  on delete set null;

create or replace function public.valmex_block_issued_warranty_mutation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if TG_OP = 'DELETE' then
    if old.issued_at is not null then
      raise exception 'Certificatele emise nu pot fi șterse. Folosește anularea administrativă.';
    end if;
    return old;
  end if;

  if old.issued_at is not null
     and current_setting('app.valmex_warranty_cancel', true) is distinct from 'on' then
    -- Permite exclusiv eliminarea referinței către actul de recepție
    -- atunci când documentul respectiv este șters. Restul certificatului
    -- emis rămâne imuabil.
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
