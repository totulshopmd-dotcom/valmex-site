-- VALMEX: documented quotation refusal with independent history and private attachments.
-- Safe to re-run: table, bucket and policies are created idempotently.

create table if not exists public.quotation_refusals (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null unique references public.quotations(id) on delete cascade,
  reason text not null,
  explanation text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  refused_at timestamptz not null default now(),
  refused_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id),
  history jsonb not null default '[]'::jsonb,
  is_confirmed boolean not null default false,
  constraint quotation_refusals_reason_check
    check (reason in ('neprecizat','pret_oferta','termen_executie','alt_furnizor','nu_mai_doreste','alt_motiv'))
);

alter table public.quotation_refusals
  add column if not exists is_confirmed boolean not null default false;

alter table public.quotation_refusals
  drop constraint if exists quotation_refusals_reason_check;
alter table public.quotation_refusals
  add constraint quotation_refusals_reason_check
  check (reason in ('neprecizat','pret_oferta','termen_executie','alt_furnizor','nu_mai_doreste','alt_motiv'));

alter table public.quotation_refusals enable row level security;
grant select,insert,update,delete on public.quotation_refusals to authenticated;

drop policy if exists "VALMEX users view quotation refusals" on public.quotation_refusals;
create policy "VALMEX users view quotation refusals"
on public.quotation_refusals for select to authenticated
using (
  has_crm_permission('quotes.create'::text)
  and exists (
    select 1 from public.quotations q
    where q.id=quotation_refusals.quotation_id and q.deleted_at is null
  )
);

drop policy if exists "VALMEX users create quotation refusals" on public.quotation_refusals;
create policy "VALMEX users create quotation refusals"
on public.quotation_refusals for insert to authenticated
with check (
  has_crm_permission('quotes.create'::text)
  and refused_by=auth.uid()
  and exists (
    select 1 from public.quotations q
    where q.id=quotation_refusals.quotation_id and q.deleted_at is null
      and (
        current_user_role()='administrator'::text
        or (current_user_role()='vanzari'::text and q.created_by=auth.uid())
      )
  )
);

drop policy if exists "VALMEX owners update quotation refusals" on public.quotation_refusals;
create policy "VALMEX owners update quotation refusals"
on public.quotation_refusals for update to authenticated
using (
  has_crm_permission('quotes.create'::text)
  and exists (
    select 1 from public.quotations q
    where q.id=quotation_refusals.quotation_id and q.deleted_at is null
      and (
        current_user_role()='administrator'::text
        or (current_user_role()='vanzari'::text and q.created_by=auth.uid())
      )
  )
)
with check (
  has_crm_permission('quotes.create'::text)
  and updated_by=auth.uid()
  and exists (
    select 1 from public.quotations q
    where q.id=quotation_refusals.quotation_id and q.deleted_at is null
      and (
        current_user_role()='administrator'::text
        or (current_user_role()='vanzari'::text and q.created_by=auth.uid())
      )
  )
);

drop policy if exists "VALMEX users remove unfinished quotation refusals" on public.quotation_refusals;
create policy "VALMEX users remove unfinished quotation refusals"
on public.quotation_refusals for delete to authenticated
using (
  is_confirmed=false
  and has_crm_permission('quotes.create'::text)
  and exists (
    select 1 from public.quotations q
    where q.id=quotation_refusals.quotation_id and q.deleted_at is null
      and (
        current_user_role()='administrator'::text
        or (current_user_role()='vanzari'::text and q.created_by=auth.uid())
      )
  )
);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values (
  'valmex-offer-refusals',
  'valmex-offer-refusals',
  false,
  10485760,
  array['image/jpeg','image/png','application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "VALMEX users read offer refusal attachments" on storage.objects;
create policy "VALMEX users read offer refusal attachments"
on storage.objects for select to authenticated
using (
  bucket_id='valmex-offer-refusals'
  and has_crm_permission('quotes.create'::text)
  and exists (
    select 1
    from public.quotation_refusals r
    join public.quotations q on q.id=r.quotation_id
    where r.id::text=(storage.foldername(objects.name))[2]
      and r.quotation_id::text=(storage.foldername(objects.name))[1]
      and q.deleted_at is null
  )
);

drop policy if exists "VALMEX users upload offer refusal attachments" on storage.objects;
create policy "VALMEX users upload offer refusal attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id='valmex-offer-refusals'
  and has_crm_permission('quotes.create'::text)
  and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
  and exists (
    select 1 from public.quotations q
    where q.id::text=(storage.foldername(name))[1] and q.deleted_at is null
  )
);

drop policy if exists "VALMEX users delete offer refusal attachments" on storage.objects;
create policy "VALMEX users delete offer refusal attachments"
on storage.objects for delete to authenticated
using (
  bucket_id='valmex-offer-refusals'
  and has_crm_permission('quotes.create'::text)
  and exists (
    select 1 from public.quotations q
    where q.id::text=(storage.foldername(objects.name))[1] and q.deleted_at is null
  )
);

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='quotation_refusals'
  ) then
    alter publication supabase_realtime add table public.quotation_refusals;
  end if;
end $$;
