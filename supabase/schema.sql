-- Wall: posts table, public read/insert, realtime, and a photo bucket.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author text not null default 'Anonymous'
    check (char_length(btrim(author)) between 1 and 40),
  message text not null default ''
    check (char_length(message) <= 280),
  image_url text,
  created_at timestamptz not null default now(),
  constraint posts_has_content check (char_length(btrim(message)) > 0 or image_url is not null)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);

alter table public.posts enable row level security;

drop policy if exists "Anyone can read posts" on public.posts;
create policy "Anyone can read posts" on public.posts
  for select to anon, authenticated using (true);

drop policy if exists "Anyone can write on the wall" on public.posts;
create policy "Anyone can write on the wall" on public.posts
  for insert to anon, authenticated
  with check (
    char_length(message) <= 280
    and (image_url is null or image_url like '%/storage/v1/object/public/wall-photos/%')
  );

-- Live feed
do $$ begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null;
end $$;

-- Photos: public bucket, images only, 5 MB cap
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wall-photos', 'wall-photos', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can upload wall photos" on storage.objects;
create policy "Anyone can upload wall photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'wall-photos');
