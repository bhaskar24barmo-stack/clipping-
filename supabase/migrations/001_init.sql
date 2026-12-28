-- Run this in Supabase SQL Editor to enable cloud persistence for BARMO Clip Studio

create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  source_type text not null default 'upload',
  source_url text,
  status text not null default 'draft',
  duration_seconds double precision,
  thumbnail_url text,
  aspect_ratio text not null default '9:16',
  active_style_slug text not null default 'cinematic',
  clips_count integer not null default 0,
  exports_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  original_filename text not null,
  mime_type text not null default 'video/mp4',
  file_size_bytes bigint not null default 0,
  duration_seconds double precision,
  width integer,
  height integer,
  fps double precision,
  has_audio boolean not null default true,
  asset_role text not null default 'source',
  thumbnail_url text,
  file_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.editing_states (
  project_id uuid primary key references public.projects(id) on delete cascade,
  aspect_ratio text not null default '9:16',
  style_slug text not null default 'cinematic',
  duration_seconds double precision not null default 30,
  tracks jsonb not null default '[]'::jsonb,
  captions jsonb not null default '[]'::jsonb,
  state_snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
