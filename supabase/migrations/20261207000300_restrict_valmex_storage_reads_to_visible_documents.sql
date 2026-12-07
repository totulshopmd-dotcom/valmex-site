-- Restrict private client archive downloads to objects represented by visible document records.
-- Internal-calculation visibility remains governed by the documents table RLS policy.
drop policy if exists "VALMEX employees view files" on storage.objects;
create policy "VALMEX employees view linked authorized files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'valmex-clienti'
  and (
    public.current_user_role() = 'administrator'
    or exists (
      select 1
      from public.documents d
      where d.storage_path = storage.objects.name
    )
  )
);
