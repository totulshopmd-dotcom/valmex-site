alter table public.quotations
  drop constraint if exists quotations_status_valid;

alter table public.quotations
  add constraint quotations_status_valid
  check (status = any (array[
    'ciorna'::text,
    'transmisa'::text,
    'acceptata'::text,
    'in_lucru'::text,
    'finalizata'::text,
    'refuzata'::text,
    'expirata'::text,
    'arhivata'::text
  ]));
