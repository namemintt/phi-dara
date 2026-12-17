-- Phi Dara MVP schema. Every table is private to its owner via Row Level Security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  locale text not null default 'en' check (locale in ('en', 'th')),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  created_at timestamptz not null default now()
);

-- Create a profile row automatically when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Theme label for a day, e.g. "Work-from-home day"
create table public.day_notes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  theme_label text,
  primary key (user_id, date)
);

create type public.task_priority as enum ('high', 'medium', 'low', 'none');

-- Overdue = date < today and done_at is null
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 500),
  date date not null,
  time time,
  priority public.task_priority not null default 'none',
  done_at timestamptz,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index tasks_user_date on public.tasks (user_id, date);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text,
  sort_order double precision not null default 0
);

-- weekdays: 0 = Sunday … 6 = Saturday; empty = every day
create table public.routine_steps (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  note text,
  weekdays smallint[] not null default '{}',
  sort_order double precision not null default 0
);

-- target_per_day 1 = a single tick; more = a counter (e.g. 8 glasses)
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  target_per_day int not null default 1 check (target_per_day >= 1),
  unit text,
  sort_order double precision not null default 0
);

-- One row per item per day
create table public.checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_type text not null check (item_type in ('step', 'habit')),
  item_id uuid not null,
  date date not null,
  count int not null default 1 check (count >= 0),
  primary key (user_id, item_type, item_id, date)
);

-- Row Level Security: owners only
alter table public.profiles enable row level security;
alter table public.day_notes enable row level security;
alter table public.tasks enable row level security;
alter table public.routines enable row level security;
alter table public.routine_steps enable row level security;
alter table public.habits enable row level security;
alter table public.checkins enable row level security;

create policy "own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own day notes" on public.day_notes
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own tasks" on public.tasks
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own routines" on public.routines
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own routine steps" on public.routine_steps
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own habits" on public.habits
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own checkins" on public.checkins
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The signup trigger function must not be callable through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
