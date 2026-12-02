-- Private bucket for recruitment uploads.
-- The bucket is not public, so there is no public CDN listing.
-- anon may insert and download by exact path (the admin UI downloads recorded paths).
-- Upsert is intentionally not granted.

insert into storage.buckets (id, name, public)
values ('recruit-submissions', 'recruit-submissions', false)
on conflict (id) do nothing;

update storage.buckets
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = null
where id = 'recruit-submissions';

drop policy if exists recruit_submissions_insert on storage.objects;
create policy recruit_submissions_insert
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'recruit-submissions');

drop policy if exists recruit_submissions_select on storage.objects;
create policy recruit_submissions_select
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'recruit-submissions');
