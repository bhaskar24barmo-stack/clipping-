-- Optional: run in Supabase SQL Editor for no-login testing
-- Allows anonymous/unauthenticated requests to read & write studio tables and storage buckets.

alter table public.projects disable row level security;
alter table public.media_assets disable row level security;
alter table public.analysis_cache disable row level security;
alter table public.edit_plans disable row level security;
alter table public.render_jobs disable row level security;
alter table public.exports disable row level security;
alter table public.caption_presets disable row level security;
alter table public.brand_kits disable row level security;

drop policy if exists "Anon read/write storage objects" on storage.objects;
create policy "Anon read/write storage objects" on storage.objects
  for all to anon, authenticated
  using (bucket_id in ('sources','proxies','exports','brand-assets'))
  with check (bucket_id in ('sources','proxies','exports','brand-assets'));
