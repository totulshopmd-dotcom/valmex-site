-- Keep quotation.status exclusively commercial.
-- Project execution progress remains in projects.status and is updated per project.
-- Legacy quotation execution statuses are normalized to accepted; the existing
-- project.status values are intentionally left untouched.
begin;

update public.quotations
set status = 'acceptata',
    updated_at = now()
where status in ('in_lucru', 'finalizata');

alter table public.quotations
  drop constraint if exists quotations_status_valid;

alter table public.quotations
  add constraint quotations_status_valid
  check (status = any (array[
    'ciorna'::text,
    'trimisa'::text,
    'transmisa'::text,
    'acceptata'::text,
    'refuzata'::text,
    'expirata'::text,
    'arhivata'::text
  ]));

commit;
