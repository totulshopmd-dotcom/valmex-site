alter table public.documents
  add column if not exists document_number text,
  add column if not exists document_date date,
  add column if not exists version integer not null default 1,
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists related_document_id uuid references public.documents(id) on delete set null;

alter table public.documents drop constraint if exists documents_version_positive;
alter table public.documents add constraint documents_version_positive check (version > 0);
alter table public.documents drop constraint if exists documents_metadata_object;
alter table public.documents add constraint documents_metadata_object check (jsonb_typeof(metadata) = 'object');

alter table public.payments
  add column if not exists document_id uuid references public.documents(id) on delete set null;

alter table public.contracts
  add column if not exists object_type text,
  add column if not exists version integer not null default 1,
  add column if not exists parent_contract_id uuid references public.contracts(id) on delete restrict,
  add column if not exists document_id uuid references public.documents(id) on delete set null,
  add column if not exists quotation_snapshot jsonb,
  add column if not exists payment_schedule jsonb;

alter table public.contracts drop constraint if exists contracts_object_type_valid;
alter table public.contracts add constraint contracts_object_type_valid
  check (object_type is null or object_type in ('constructie_noua','renovare'));
alter table public.contracts drop constraint if exists contracts_version_positive;
alter table public.contracts add constraint contracts_version_positive check (version > 0);

create index if not exists documents_project_category_created_idx
  on public.documents(project_id, category, created_at desc);
create index if not exists documents_client_created_idx
  on public.documents(client_id, created_at desc);
create index if not exists payments_document_id_idx
  on public.payments(document_id);
create index if not exists contracts_project_version_idx
  on public.contracts(project_id, version desc);
