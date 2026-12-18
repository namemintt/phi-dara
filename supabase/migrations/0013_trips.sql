-- Trips: plan a trip with the people going. Unlike the rest of the app, a
-- trip is shared: everyone on trip_members can see it, owners and editors can
-- change it. Access is checked through trip_members, not user_id.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  -- countries, cities or provinces, in the order typed
  places text[] not null default '{}' check (cardinality(places) <= 12),
  -- no dates yet = a wishlist trip
  start_date date,
  end_date date,
  cover_path text check (cover_path is null or length(cover_path) <= 300),
  -- read-only link for people not on the trip (no money shown)
  share_token uuid not null default gen_random_uuid() unique,
  view_link_on boolean not null default false,
  -- members see Budget & split (used from Phase 7B)
  show_budget boolean not null default true,
  created_at timestamptz not null default now(),
  check ((start_date is null) = (end_date is null)),
  check (end_date is null or end_date >= start_date),
  check (end_date is null or end_date - start_date <= 60)
);
create index trips_owner on public.trips (owner_id);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- empty until the invited person signs in with this email
  user_id uuid references auth.users (id) on delete cascade,
  email text not null check (length(email) between 3 and 200),
  display_name text check (display_name is null or length(display_name) <= 60),
  role text not null default 'editor' check (role in ('owner', 'editor', 'viewer')),
  color text check (color is null or length(color) <= 20),
  created_at timestamptz not null default now(),
  unique (trip_id, email),
  unique (trip_id, user_id)
);
create index trip_members_user on public.trip_members (user_id);
create index trip_members_email on public.trip_members (lower(email)) where user_id is null;

create table public.trip_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null check (kind in ('flight', 'stay', 'transport', 'activity', 'other')),
  title text not null check (length(title) between 1 and 120),
  details text check (details is null or length(details) <= 300),
  start_date date,
  end_date date,
  start_time text check (start_time is null or start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time text check (end_time is null or end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  price numeric(12, 2) check (price is null or price >= 0),
  per_person boolean not null default false,
  ref text check (ref is null or length(ref) <= 60),
  status text not null default 'to_book' check (status in ('booked', 'to_book')),
  link text check (link is null or length(link) <= 500),
  sort_order double precision not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index trip_bookings_trip on public.trip_bookings (trip_id);

-- One place on one day of the itinerary.
create table public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  date date not null,
  time text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  title text not null check (length(title) between 1 and 120),
  note text check (note is null or length(note) <= 1000),
  cost numeric(12, 2) check (cost is null or cost >= 0),
  booked boolean not null default false,
  photo_path text check (photo_path is null or length(photo_path) <= 300),
  -- how to get from here to the next stop, e.g. "JR Yamanote · 2 stops · ¥150"
  transport text check (transport is null or length(transport) <= 120),
  sort_order double precision not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index trip_stops_trip_date on public.trip_stops (trip_id, date);

create table public.trip_days (
  trip_id uuid not null references public.trips (id) on delete cascade,
  date date not null,
  title text check (title is null or length(title) <= 80),
  note text check (note is null or length(note) <= 2000),
  primary key (trip_id, date)
);

create table public.trip_links (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  label text not null check (length(label) between 1 and 80),
  url text not null check (length(url) between 1 and 500),
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index trip_links_trip on public.trip_links (trip_id);

-- "Before we go" checklist, shared by everyone on the trip.
create table public.trip_todos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  done boolean not null default false,
  due_date date,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index trip_todos_trip on public.trip_todos (trip_id);

-- ---------------------------------------------------------------- access

-- True when the signed-in person is on the trip (and may edit, if asked).
-- security definer so policies on trip_members don't check themselves.
create or replace function public.is_trip_member(t uuid, editing boolean default false)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members m
    where m.trip_id = t
      and m.user_id = (select auth.uid())
      and (not editing or m.role in ('owner', 'editor'))
  );
$$;

create or replace function public.is_trip_owner(t uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()));
$$;

revoke all on function public.is_trip_member(uuid, boolean), public.is_trip_owner(uuid) from public, anon;
grant execute on function public.is_trip_member(uuid, boolean), public.is_trip_owner(uuid) to authenticated;

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_bookings enable row level security;
alter table public.trip_stops enable row level security;
alter table public.trip_days enable row level security;
alter table public.trip_links enable row level security;
alter table public.trip_todos enable row level security;

create policy "members read trips" on public.trips for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_trip_member(id));
create policy "anyone signed in starts a trip" on public.trips for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "editors change trips" on public.trips for update to authenticated
  using (public.is_trip_member(id, true)) with check (public.is_trip_member(id, true));
create policy "owner deletes trips" on public.trips for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "members see who is going" on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "owner invites" on public.trip_members for insert to authenticated
  with check (public.is_trip_owner(trip_id) and role <> 'owner');
create policy "owner changes roles" on public.trip_members for update to authenticated
  using (public.is_trip_owner(trip_id) and role <> 'owner')
  with check (public.is_trip_owner(trip_id) and role <> 'owner');
create policy "owner removes, anyone leaves" on public.trip_members for delete to authenticated
  using (role <> 'owner' and (public.is_trip_owner(trip_id) or user_id = (select auth.uid())));

-- The rest: everyone on the trip reads, owners and editors write.
do $$
declare t text;
begin
  foreach t in array array['trip_bookings', 'trip_stops', 'trip_days', 'trip_links', 'trip_todos'] loop
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_trip_member(trip_id))', t);
    execute format('create policy "editors add" on public.%I for insert to authenticated with check (public.is_trip_member(trip_id, true))', t);
    execute format('create policy "editors change" on public.%I for update to authenticated using (public.is_trip_member(trip_id, true)) with check (public.is_trip_member(trip_id, true))', t);
    execute format('create policy "editors remove" on public.%I for delete to authenticated using (public.is_trip_member(trip_id, true))', t);
  end loop;
end $$;

revoke all on public.trips, public.trip_members, public.trip_bookings, public.trip_stops,
  public.trip_days, public.trip_links, public.trip_todos from anon;

-- A new trip puts its owner on the member list.
create or replace function public.trips_add_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.trip_members (trip_id, user_id, email, display_name, role)
  select new.id, new.owner_id, u.email, p.name, 'owner'
  from auth.users u left join public.profiles p on p.id = u.id
  where u.id = new.owner_id;
  return new;
end;
$$;
create trigger trips_add_owner after insert on public.trips
  for each row execute function public.trips_add_owner();

-- Ownership can't be handed over by editing the row.
create or replace function public.trips_keep_owner()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.owner_id := old.owner_id;
  new.share_token := old.share_token;
  return new;
end;
$$;
create trigger trips_keep_owner before update on public.trips
  for each row execute function public.trips_keep_owner();

-- Invites wait under an email. When that person signs in, this joins them up.
create or replace function public.claim_trip_invites()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_email text;
  n integer;
begin
  if me is null then return 0; end if;
  select email into my_email from auth.users where id = me;
  if my_email is null then return 0; end if;
  update public.trip_members m
  set user_id = me,
      display_name = coalesce(m.display_name, (select name from public.profiles where id = me))
  where m.user_id is null
    and lower(m.email) = lower(my_email)
    and not exists (select 1 from public.trip_members x where x.trip_id = m.trip_id and x.user_id = me);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.claim_trip_invites() from public, anon;
grant execute on function public.claim_trip_invites() to authenticated;

-- The read-only page behind a trip's view link: the plan, no money, no people.
create or replace function public.trip_public(token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'name', t.name,
    'places', t.places,
    'start_date', t.start_date,
    'end_date', t.end_date,
    'days', coalesce((select jsonb_agg(jsonb_build_object('date', d.date, 'title', d.title) order by d.date)
                      from public.trip_days d where d.trip_id = t.id), '[]'::jsonb),
    'stops', coalesce((select jsonb_agg(jsonb_build_object('date', s.date, 'time', s.time, 'title', s.title,
                                                           'note', s.note, 'transport', s.transport)
                                        order by s.date, s.time nulls last, s.sort_order)
                       from public.trip_stops s where s.trip_id = t.id), '[]'::jsonb),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('kind', b.kind, 'title', b.title, 'details', b.details,
                                                              'start_date', b.start_date, 'end_date', b.end_date,
                                                              'start_time', b.start_time, 'end_time', b.end_time)
                                           order by b.start_date nulls last, b.start_time nulls last)
                          from public.trip_bookings b where b.trip_id = t.id and b.kind in ('flight', 'stay', 'transport')),
                         '[]'::jsonb)
  )
  from public.trips t
  where t.share_token = token and t.view_link_on;
$$;
revoke all on function public.trip_public(uuid) from public;
grant execute on function public.trip_public(uuid) to anon, authenticated;

-- ---------------------------------------------------------------- photos

-- Covers and stop photos: a private bucket, one folder per trip.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-media', 'trip-media', false, 5242880, '{image/jpeg,image/png,image/webp,image/gif}')
on conflict (id) do nothing;

create or replace function public.trip_folder_ok(object_name text, editing boolean)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare folder text := split_part(object_name, '/', 1);
begin
  if folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.is_trip_member(folder::uuid, editing);
end;
$$;
revoke all on function public.trip_folder_ok(text, boolean) from public, anon;
grant execute on function public.trip_folder_ok(text, boolean) to authenticated;

create policy "trip media read" on storage.objects for select to authenticated
  using (bucket_id = 'trip-media' and public.trip_folder_ok(name, false));
create policy "trip media add" on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-media' and public.trip_folder_ok(name, true));
create policy "trip media change" on storage.objects for update to authenticated
  using (bucket_id = 'trip-media' and public.trip_folder_ok(name, true));
create policy "trip media remove" on storage.objects for delete to authenticated
  using (bucket_id = 'trip-media' and public.trip_folder_ok(name, true));

-- Trips is a new section, on for everyone.
alter table public.profiles alter column sections set default '{tasks,calendar,routines,habits,money,goals,social,trips}';
update public.profiles set sections = array_append(sections, 'trips') where not ('trips' = any (sections));
