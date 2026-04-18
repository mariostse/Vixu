insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'assets',
  'assets',
  true,
  52428800,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update set public = excluded.public;

create policy "Public read generated assets"
  on storage.objects for select
  using (bucket_id = 'assets');
