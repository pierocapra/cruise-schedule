-- Demo visitors are anonymous users: same role (authenticated) as everyone
-- else, but with is_anonymous = true in their token. They may not upload.
-- Restrictive: this rule must pass as well as the existing insert policy.
create policy "source_files_objects_no_demo_uploads"
  on storage.objects
  as restrictive
  for insert
  to authenticated
  with check (
    bucket_id <> 'source-files'
    or coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );