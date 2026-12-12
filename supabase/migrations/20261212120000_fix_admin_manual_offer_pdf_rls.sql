drop policy if exists "VALMEX quote creators upload offer PDFs" on storage.objects;
create policy "VALMEX quote creators upload offer PDFs"
on storage.objects for insert to authenticated
with check (
  bucket_id='valmex-clienti'
  and (
    public.current_user_role()='administrator'
    or public.has_crm_permission('quotes.pdf_client')
  )
  and name ~ '^clients/[0-9a-fA-F-]{36}/projects/[0-9a-fA-F-]{36}/VMX-O-[0-9]+(-v[0-9]+)?-oferta-client[.]pdf$'
);

drop policy if exists "VALMEX quote creators register offer PDFs" on public.documents;
create policy "VALMEX quote creators register offer PDFs"
on public.documents for insert to authenticated
with check (
  uploaded_by=auth.uid()
  and category='oferta_client'
  and metadata->>'manual_offer'='true'
  and (
    public.current_user_role()='administrator'
    or public.has_crm_permission('quotes.pdf_client')
  )
);