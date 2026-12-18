-- Trips 7D · Memories: a free-form scrapbook board. Everyone on the trip can
-- add to it (Can view included); you move or change your own things, and
-- owners and editors can tidy anything.

create table public.trip_board_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null check (kind in ('photo', 'note', 'text', 'ticket', 'sticker', 'tape', 'link')),
  x real not null default 0,
  y real not null default 0,
  w real not null default 240 check (w between 10 and 4000),
  h real not null default 180 check (h between 10 and 4000),
  rotation real not null default 0 check (rotation between -360 and 360),
  z integer not null default 0,
  -- what's on it: text, colour, photo path, frame, link…
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object' and pg_column_size(content) <= 4000),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trip_board_items_trip on public.trip_board_items (trip_id);

alter table public.trip_board_items enable row level security;
create policy "members see the board" on public.trip_board_items for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "members add to the board" on public.trip_board_items for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_trip_member(trip_id));
create policy "own items, or editors" on public.trip_board_items for update to authenticated
  using (public.is_trip_member(trip_id) and (created_by = (select auth.uid()) or public.is_trip_member(trip_id, true)))
  with check (public.is_trip_member(trip_id));
create policy "remove own items, or editors" on public.trip_board_items for delete to authenticated
  using (public.is_trip_member(trip_id) and (created_by = (select auth.uid()) or public.is_trip_member(trip_id, true)));
revoke all on public.trip_board_items from anon;

create or replace function public.trip_board_touch()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.trip_id := old.trip_id;
  return new;
end;
$$;
create trigger trip_board_touch before update on public.trip_board_items
  for each row execute function public.trip_board_touch();

-- Live updates: others see things move within a second or two.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.trip_board_items;
  end if;
end $$;
