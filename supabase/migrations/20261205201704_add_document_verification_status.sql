alter table public.documents
  add column if not exists verification_status text not null default 'uploaded',
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid references public.profiles(id) on delete set null;

alter table public.documents drop constraint if exists documents_verification_status_valid;
alter table public.documents add constraint documents_verification_status_valid
  check (verification_status in ('generated','uploaded','verified'));

create index if not exists documents_project_status_created_idx
  on public.documents(project_id, verification_status, created_at desc);
