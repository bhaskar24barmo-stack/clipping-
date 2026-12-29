-- BARMO Clip Studio — Idempotent Supabase Schema, RLS, Private Storage & Realtime
-- Safe to run in Supabase SQL Editor even if older tables already exist.

create extension if not exists "pgcrypto";

-- 1. Profiles (mirrors auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  status text not null default 'draft',
  target_ratio text not null default '9:16',
  style_slug text not null default 'clean',
  source_duration_seconds double precision not null default 0,
  thumbnail_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  add column if not exists target_ratio text not null default '9:16',
  add column if not exists style_slug text not null default 'clean',
  add column if not exists source_duration_seconds double precision not null default 0,
  add column if not exists thumbnail_path text;

alter table public.projects enable row level security;
drop policy if exists "Users manage own projects" on public.projects;
create policy "Users manage own projects" on public.projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 3. Media Assets (private Storage references; never public)
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null default 'source',
  storage_bucket text not null default 'sources',
  storage_path text not null default '',
  file_name text not null default 'video.mp4',
  mime_type text not null default 'video/mp4',
  file_size_bytes bigint not null default 0,
  sha256 text,
  duration_seconds double precision not null default 0,
  width integer,
  height integer,
  fps double precision,
  created_at timestamptz not null default now()
);

alter table public.media_assets
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  add column if not exists kind text not null default 'source',
  add column if not exists storage_bucket text not null default 'sources',
  add column if not exists storage_path text not null default '',
  add column if not exists file_name text not null default 'video.mp4',
  add column if not exists sha256 text;

alter table public.media_assets enable row level security;
drop policy if exists "Users manage own media" on public.media_assets;
create policy "Users manage own media" on public.media_assets
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 4. Analysis Cache (keyed by media_id / sha256 so style edits never re-transcribe)
create table if not exists public.analysis_cache (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid not null references public.media_assets(id) on delete cascade,
  sha256 text,
  transcript_json jsonb not null default '[]'::jsonb,
  scenes_json jsonb not null default '[]'::jsonb,
  faces_json jsonb not null default '[]'::jsonb,
  silences_json jsonb not null default '[]'::jsonb,
  loudness_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.analysis_cache
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.analysis_cache enable row level security;
drop policy if exists "Users manage own analysis_cache" on public.analysis_cache;
create policy "Users manage own analysis_cache" on public.analysis_cache
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 5. Edit Plans (single versioned JSON driving Remotion preview & export)
create table if not exists public.edit_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version integer not null default 1,
  label text not null default 'Initial plan',
  plan_json jsonb not null,
  created_by text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.edit_plans
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.edit_plans enable row level security;
drop policy if exists "Users manage own edit_plans" on public.edit_plans;
create policy "Users manage own edit_plans" on public.edit_plans
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 6. Render Jobs (Realtime enabled for live progress)
create table if not exists public.render_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  edit_plan_id uuid references public.edit_plans(id) on delete set null,
  job_type text not null default 'export',
  status text not null default 'queued',
  progress integer not null default 0,
  stage text not null default 'Queued',
  error_message text,
  output_media_id uuid references public.media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.render_jobs
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.render_jobs enable row level security;
drop policy if exists "Users manage own render_jobs" on public.render_jobs;
create policy "Users manage own render_jobs" on public.render_jobs
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 7. Exports
create table if not exists public.exports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  render_job_id uuid references public.render_jobs(id) on delete set null,
  media_id uuid references public.media_assets(id) on delete set null,
  aspect_ratio text not null default '9:16',
  fps integer not null default 30,
  duration_seconds double precision not null default 0,
  file_size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);

alter table public.exports
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.exports enable row level security;
drop policy if exists "Users manage own exports" on public.exports;
create policy "Users manage own exports" on public.exports
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 8. Caption Presets (system + user custom)
create table if not exists public.caption_presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  config_json jsonb not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.caption_presets
  add column if not exists owner_id uuid references auth.users(id) on delete cascade;

alter table public.caption_presets enable row level security;
drop policy if exists "View system or own caption presets" on public.caption_presets;
create policy "View system or own caption presets" on public.caption_presets
  for select using (is_system = true or auth.uid() = owner_id);
drop policy if exists "Manage own caption presets" on public.caption_presets;
create policy "Manage own caption presets" on public.caption_presets
  for insert with check (auth.uid() = owner_id and is_system = false);
drop policy if exists "Update own caption presets" on public.caption_presets;
create policy "Update own caption presets" on public.caption_presets
  for update using (auth.uid() = owner_id and is_system = false);
drop policy if exists "Delete own caption presets" on public.caption_presets;
create policy "Delete own caption presets" on public.caption_presets
  for delete using (auth.uid() = owner_id and is_system = false);

-- 9. Brand Kits
create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  primary_color text not null default '#C6FF3E',
  secondary_color text not null default '#141414',
  accent_color text not null default '#F4F4F5',
  font_family text not null default 'Inter',
  logo_path text,
  intro_path text,
  outro_path text,
  created_at timestamptz not null default now()
);

alter table public.brand_kits
  add column if not exists owner_id uuid references auth.users(id) on delete cascade default auth.uid();

alter table public.brand_kits enable row level security;
drop policy if exists "Users manage own brand_kits" on public.brand_kits;
create policy "Users manage own brand_kits" on public.brand_kits
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 10. Realtime for render_jobs
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'render_jobs'
  ) then
    alter publication supabase_realtime add table public.render_jobs;
  end if;
end $$;

-- 11. Private Storage Buckets (50 MB Free-tier limit enforced in app & bucket config)
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('sources', 'sources', false, 52428800),
  ('proxies', 'proxies', false, 52428800),
  ('exports', 'exports', false, 52428800),
  ('brand-assets', 'brand-assets', false, 10485760)
on conflict (id) do update set public = false;

-- Storage RLS: users can only read/write inside their own {user_id}/ folder
drop policy if exists "Users read own storage objects" on storage.objects;
create policy "Users read own storage objects" on storage.objects
  for select to authenticated
  using (bucket_id in ('sources','proxies','exports','brand-assets') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users upload own storage objects" on storage.objects;
create policy "Users upload own storage objects" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('sources','proxies','exports','brand-assets') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own storage objects" on storage.objects;
create policy "Users update own storage objects" on storage.objects
  for update to authenticated
  using (bucket_id in ('sources','proxies','exports','brand-assets') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own storage objects" on storage.objects;
create policy "Users delete own storage objects" on storage.objects
  for delete to authenticated
  using (bucket_id in ('sources','proxies','exports','brand-assets') and (storage.foldername(name))[1] = auth.uid()::text);
