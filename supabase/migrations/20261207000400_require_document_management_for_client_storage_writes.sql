-- Storage writes to the client archive require the same document-management permission as document records.
drop policy if exists "VALMEX employees upload files" on storage.objects;
create policy "VALMEX authorized users upload client files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'valmex-clienti'
  and public.has_crm_permission('documents.manage')
);

drop policy if exists "VALMEX employees update files" on storage.objects;
create policy "VALMEX authorized users update client files"
on storage.objects for update to authenticated
using (
  bucket_id = 'valmex-clienti'
  and public.has_crm_permission('documents.manage')
)
with check (
  bucket_id = 'valmex-clienti'
  and public.has_crm_permission('documents.manage')
);
