-- Money: personal income and spending, looked at month by month.
-- Categories can carry a monthly budget; bills repeat every month and
-- turn into an expense when marked paid.

create table public.money_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  name text not null check (length(name) between 1 and 40),
  color text,
  monthly_budget numeric(12, 2) check (monthly_budget is null or monthly_budget >= 0),
  sort_order double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index money_categories_user on public.money_categories (user_id);

create table public.money_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  category_id uuid,
  due_day smallint not null check (due_day between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.money_categories (id, user_id) on delete set null (category_id)
);
create index money_bills_user on public.money_bills (user_id);

create table public.money_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('expense', 'income')),
  amount numeric(12, 2) not null check (amount > 0),
  category_id uuid,
  note text check (note is null or length(note) <= 200),
  bill_id uuid,
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.money_categories (id, user_id) on delete set null (category_id),
  foreign key (bill_id, user_id) references public.money_bills (id, user_id) on delete set null (bill_id)
);
create index money_entries_user_date on public.money_entries (user_id, date);

alter table public.money_categories enable row level security;
alter table public.money_bills enable row level security;
alter table public.money_entries enable row level security;
create policy "own money categories" on public.money_categories
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money bills" on public.money_bills
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money entries" on public.money_entries
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.money_categories, public.money_bills, public.money_entries from anon;

-- Month start day and overall monthly budget.
alter table public.profiles add column money_settings jsonb not null default '{}'::jsonb;

-- Money is a new section: on for everyone, new and existing.
alter table public.profiles alter column sections set default '{tasks,calendar,routines,habits,money}';
update public.profiles set sections = array_append(sections, 'money') where not ('money' = any (sections));
