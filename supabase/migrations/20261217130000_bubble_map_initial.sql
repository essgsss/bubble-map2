-- Bubble Map: database setup (version 1).
--
-- Run once in your Supabase project: SQL Editor → New query → paste this whole file → Run.
-- Safe to run again: it only creates what is missing and replaces its own policies.
--
-- Creates
--   public.maps                  each user's maps. Only the owner can read or change them.
--   public.map_shares            at most one active read-only link per map. Only the owner can
--                                create, read, change or delete it; nobody else can read the table.
--   public.get_shared_map(id)    the only way a visitor can read a shared map: returns the
--                                encrypted snapshot of one active link, and nothing else
--                                (never the owner, the map id or the link key).
--   public.bubble_map_schema_version()   lets the app's connection check confirm this file was run.
--   storage bucket map-assets    private: owners' photos and reference images.
--   storage bucket shared-assets public: photo copies for share links, under random names.
--
-- Not SQL (do it in the dashboard): Authentication → Sign In / Providers → Email enabled,
-- and Authentication → URL Configuration → your site address as Site URL and Redirect URL.

-- ------------------------------------------------------------------ maps
create table if not exists public.maps (
  id          text primary key check (id ~ '^m[0-9a-f]{16}$'),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default 'Untitled map' check (char_length(title) <= 200),
  data        jsonb not null,
  preview     jsonb,
  node_count  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists maps_owner_updated_idx on public.maps (owner_id, updated_at desc);

alter table public.maps enable row level security;

drop policy if exists "maps: owner can read"   on public.maps;
drop policy if exists "maps: owner can create" on public.maps;
drop policy if exists "maps: owner can update" on public.maps;
drop policy if exists "maps: owner can delete" on public.maps;
create policy "maps: owner can read"   on public.maps for select to authenticated using (owner_id = (select auth.uid()));
create policy "maps: owner can create" on public.maps for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "maps: owner can update" on public.maps for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "maps: owner can delete" on public.maps for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.maps from anon;
grant select, insert, update, delete on public.maps to authenticated;

-- ------------------------------------------------------------------ share links
create table if not exists public.map_shares (
  id            text primary key check (id ~ '^[0-9a-f]{24}$'),
  map_id        text not null unique references public.maps (id) on delete cascade,
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Decrypts `sealed`. Readable only by the owner (so the link can be copied from any of their
  -- devices); get_shared_map never returns it. Visitors get it only from the link itself.
  link_key      text not null check (link_key ~ '^[0-9a-f]{64}$'),
  sealed        text not null check (octet_length(sealed) <= 20000000),
  photos        jsonb not null default '{}'::jsonb,   -- photo id → path in shared-assets
  content_hash  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists map_shares_owner_idx on public.map_shares (owner_id);

alter table public.map_shares enable row level security;

drop policy if exists "map_shares: owner can read"   on public.map_shares;
drop policy if exists "map_shares: owner can create" on public.map_shares;
drop policy if exists "map_shares: owner can update" on public.map_shares;
drop policy if exists "map_shares: owner can delete" on public.map_shares;
create policy "map_shares: owner can read" on public.map_shares for select to authenticated using (owner_id = (select auth.uid()));
-- A link can only be created for (or moved to) a map the same person owns.
create policy "map_shares: owner can create" on public.map_shares for insert to authenticated
  with check (owner_id = (select auth.uid())
              and exists (select 1 from public.maps m where m.id = map_id and m.owner_id = (select auth.uid())));
create policy "map_shares: owner can update" on public.map_shares for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid())
              and exists (select 1 from public.maps m where m.id = map_id and m.owner_id = (select auth.uid())));
create policy "map_shares: owner can delete" on public.map_shares for delete to authenticated using (owner_id = (select auth.uid()));

-- Visitors (anon) get no table access at all.
revoke all on public.map_shares from anon;
grant select, insert, update, delete on public.map_shares to authenticated;

-- Read one shared map by its link id. SECURITY DEFINER so it can read past Row Level
-- Security, but it returns only the encrypted snapshot of that one active link.
-- A turned-off (deleted) or unknown link returns null.
create or replace function public.get_shared_map(p_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.sealed from public.map_shares s where s.id = p_id;
$$;
revoke all on function public.get_shared_map(text) from public;
grant execute on function public.get_shared_map(text) to anon, authenticated;

create or replace function public.bubble_map_schema_version()
returns integer
language sql
immutable
set search_path = ''
as $$ select 1 $$;
revoke all on function public.bubble_map_schema_version() from public;
grant execute on function public.bubble_map_schema_version() to anon, authenticated;

-- ------------------------------------------------------------------ storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('map-assets',    'map-assets',    false, 33554432, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('shared-assets', 'shared-assets', true,  10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Files live under "<owner's user id>/…"; each user can only touch their own folder.
drop policy if exists "bubble map: owner reads own files"   on storage.objects;
drop policy if exists "bubble map: owner uploads own files" on storage.objects;
drop policy if exists "bubble map: owner updates own files" on storage.objects;
drop policy if exists "bubble map: owner deletes own files" on storage.objects;
create policy "bubble map: owner reads own files" on storage.objects for select to authenticated
  using (bucket_id in ('map-assets', 'shared-assets') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bubble map: owner uploads own files" on storage.objects for insert to authenticated
  with check (bucket_id in ('map-assets', 'shared-assets') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bubble map: owner updates own files" on storage.objects for update to authenticated
  using (bucket_id in ('map-assets', 'shared-assets') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('map-assets', 'shared-assets') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bubble map: owner deletes own files" on storage.objects for delete to authenticated
  using (bucket_id in ('map-assets', 'shared-assets') and (storage.foldername(name))[1] = (select auth.uid())::text);
-- shared-assets is public: visitors load its photos by exact public URL, which needs no policy.
-- Nobody but the owner can list, upload, replace or delete them.
