-- Upsert also reads the resulting object row; mirror the scoped offer access.
drop policy if exists "VALMEX quote creators read offer PDFs for upsert" on storage.objects;
create policy "VALMEX quote creators read offer PDFs for upsert"
on storage.objects
for select
to authenticated
using (
  bucket_id='valmex-clienti'
  and (
    public.current_user_role()='administrator'
    or public.has_crm_permission('quotes.pdf_client')
  )
  and name ~ '^clients/[0-9a-fA-F-]{36}/projects/[0-9a-fA-F-]{36}/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
);

-- Allow authorized offer-PDF creators to replace only offer PDF objects.
-- This is required by the offer regeneration flow, which uploads with upsert=true.
drop policy if exists "VALMEX quote creators replace offer PDFs" on storage.objects;
create policy "VALMEX quote creators replace offer PDFs"
on storage.objects
for update
to authenticated
using (
  bucket_id='valmex-clienti'
  and (
    public.current_user_role()='administrator'
    or public.has_crm_permission('quotes.pdf_client')
  )
  and name ~ '^clients/[0-9a-fA-F-]{36}/projects/[0-9a-fA-F-]{36}/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
)
with check (
  bucket_id='valmex-clienti'
  and (
    public.current_user_role()='administrator'
    or public.has_crm_permission('quotes.pdf_client')
  )
  and name ~ '^clients/[0-9a-fA-F-]{36}/projects/[0-9a-fA-F-]{36}/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
);
