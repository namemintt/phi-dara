-- Trips 7C · Outfits: looks for a day or a place, and a packing list built
-- from them. Looks are personal: only you see yours unless you share one.

create table public.trip_looks (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date,
  place text check (place is null or length(place) <= 80),
  title text not null check (length(title) between 1 and 80),
  photo_path text check (photo_path is null or length(photo_path) <= 300),
  inspo_path text check (inspo_path is null or length(inspo_path) <= 300),
  -- a Pinterest or shop link for the idea
  inspo_url text check (inspo_url is null or length(inspo_url) <= 500),
  items text[] not null default '{}' check (cardinality(items) <= 30),
  tip text check (tip is null or length(tip) <= 300),
  shared boolean not null default false,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index trip_looks_trip_user on public.trip_looks (trip_id, user_id);

-- One line of my packing list. Items from my looks show up on their own;
-- a row is only stored once it's ticked, or for things I add by hand.
create table public.trip_pack_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  category text not null default 'clothes' check (category in ('clothes', 'shoes', 'extras')),
  packed boolean not null default false,
  -- added by hand (true) or ticked from a look (false)
  manual boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index trip_pack_items_name on public.trip_pack_items (trip_id, user_id, lower(name));

alter table public.trip_looks enable row level security;
alter table public.trip_pack_items enable row level security;

create policy "own looks, and shared ones" on public.trip_looks for select to authenticated
  using (user_id = (select auth.uid()) or (shared and public.is_trip_member(trip_id)));
create policy "members add own looks" on public.trip_looks for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy "change own looks" on public.trip_looks for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy "remove own looks" on public.trip_looks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "own packing list" on public.trip_pack_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));

revoke all on public.trip_looks, public.trip_pack_items from anon;

-- ---------------------------------------------------------------- photos
-- Personal uploads (outfits now, the memories board later) go in
-- <trip>/<area>/<user id>/…, which anyone on the trip may write for themselves,
-- Can view included.
create or replace function public.trip_own_folder_ok(object_name text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  folder text := split_part(object_name, '/', 1);
  area text := split_part(object_name, '/', 2);
  owner text := split_part(object_name, '/', 3);
begin
  if folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  if area not in ('looks', 'board') then return false; end if;
  if owner <> (select auth.uid())::text then return false; end if;
  return public.is_trip_member(folder::uuid);
end;
$$;
revoke all on function public.trip_own_folder_ok(text) from public, anon;
grant execute on function public.trip_own_folder_ok(text) to authenticated;

create policy "trip own media add" on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-media' and public.trip_own_folder_ok(name));
create policy "trip own media change" on storage.objects for update to authenticated
  using (bucket_id = 'trip-media' and public.trip_own_folder_ok(name));
create policy "trip own media remove" on storage.objects for delete to authenticated
  using (bucket_id = 'trip-media' and public.trip_own_folder_ok(name));
