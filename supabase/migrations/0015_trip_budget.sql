-- Trips 7B · Budget & split: what the trip cost, who paid, how it's split,
-- and who still owes whom. Balances are worked out from expenses, shares and
-- settlements; they are never stored.

-- Planned spend per category, e.g. {"flights": 75000, "food": 16000}.
alter table public.trips add column budget_plan jsonb not null default '{}'::jsonb
  check (jsonb_typeof(budget_plan) = 'object');

create table public.trip_expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null default 'other'
    check (category in ('flights', 'stays', 'transport', 'activities', 'food', 'shopping', 'other')),
  date date not null,
  -- a member, joined or still invited; they can't be removed while named on expenses (checked at end of statement, so deleting the whole trip still works)
  paid_by uuid not null references public.trip_members (id),
  split_mode text not null default 'equal' check (split_mode in ('equal', 'amount', 'some')),
  slip_path text check (slip_path is null or length(slip_path) <= 300),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (id, trip_id)
);
create index trip_expenses_trip on public.trip_expenses (trip_id, date);

-- What each person owes for one expense. They add up to the expense amount.
create table public.trip_expense_shares (
  expense_id uuid not null,
  trip_id uuid not null,
  member_id uuid not null references public.trip_members (id),
  amount numeric(12, 2) not null check (amount >= 0),
  primary key (expense_id, member_id),
  foreign key (expense_id, trip_id) references public.trip_expenses (id, trip_id) on delete cascade
);
create index trip_expense_shares_member on public.trip_expense_shares (member_id);

-- Money that changed hands to settle up: from paid to.
create table public.trip_settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_member uuid not null references public.trip_members (id),
  to_member uuid not null references public.trip_members (id),
  amount numeric(12, 2) not null check (amount > 0),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (from_member <> to_member)
);
create index trip_settlements_trip on public.trip_settlements (trip_id);

-- ---------------------------------------------------------------- access

-- Budget is for the owner, plus everyone on the trip while "Show Budget &
-- split to everyone" is on. Writing also needs Can edit.
create or replace function public.trip_budget_ok(t uuid, editing boolean default false)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_trip_owner(t)
      or (public.is_trip_member(t, editing)
          and exists (select 1 from public.trips where id = t and show_budget));
$$;
revoke all on function public.trip_budget_ok(uuid, boolean) from public, anon;
grant execute on function public.trip_budget_ok(uuid, boolean) to authenticated;

alter table public.trip_expenses enable row level security;
alter table public.trip_expense_shares enable row level security;
alter table public.trip_settlements enable row level security;

do $$
declare t text;
begin
  foreach t in array array['trip_expenses', 'trip_expense_shares', 'trip_settlements'] loop
    execute format('create policy "budget read" on public.%I for select to authenticated using (public.trip_budget_ok(trip_id))', t);
    execute format('create policy "budget add" on public.%I for insert to authenticated with check (public.trip_budget_ok(trip_id, true))', t);
    execute format('create policy "budget change" on public.%I for update to authenticated using (public.trip_budget_ok(trip_id, true)) with check (public.trip_budget_ok(trip_id, true))', t);
    execute format('create policy "budget remove" on public.%I for delete to authenticated using (public.trip_budget_ok(trip_id, true))', t);
  end loop;
end $$;
revoke all on public.trip_expenses, public.trip_expense_shares, public.trip_settlements from anon;

-- People named on an expense or settlement must be on that trip.
create or replace function public.trip_member_check()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare ids uuid[];
begin
  if tg_table_name = 'trip_expenses' then ids := array[new.paid_by];
  elsif tg_table_name = 'trip_expense_shares' then ids := array[new.member_id];
  else ids := array[new.from_member, new.to_member];
  end if;
  if exists (select 1 from unnest(ids) i
             where not exists (select 1 from public.trip_members m where m.id = i and m.trip_id = new.trip_id)) then
    raise exception 'That person is not on this trip' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.trip_member_check() from public, anon, authenticated;
create trigger trip_expenses_member before insert or update on public.trip_expenses
  for each row execute function public.trip_member_check();
create trigger trip_expense_shares_member before insert or update on public.trip_expense_shares
  for each row execute function public.trip_member_check();
create trigger trip_settlements_member before insert or update on public.trip_settlements
  for each row execute function public.trip_member_check();

-- Saves an expense and its split in one go, so shares always add up.
-- Runs as the caller: the policies above still decide who may do it.
create or replace function public.save_trip_expense(expense jsonb, shares jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  e_id uuid := (expense ->> 'id')::uuid;
  e_trip uuid := (expense ->> 'trip_id')::uuid;
  total numeric(12, 2) := (expense ->> 'amount')::numeric;
  share_sum numeric(12, 2);
begin
  if jsonb_typeof(shares) <> 'array' or jsonb_array_length(shares) = 0 then
    raise exception 'Pick at least one person to split with' using errcode = '22023';
  end if;
  select coalesce(sum((s ->> 'amount')::numeric), 0) into share_sum from jsonb_array_elements(shares) s;
  if share_sum <> total then
    raise exception 'The split adds up to %, not %', share_sum, total using errcode = '22023';
  end if;

  insert into public.trip_expenses (id, trip_id, title, amount, category, date, paid_by, split_mode, slip_path)
  values (e_id, e_trip, expense ->> 'title', total, expense ->> 'category', (expense ->> 'date')::date,
          (expense ->> 'paid_by')::uuid, expense ->> 'split_mode', nullif(expense ->> 'slip_path', ''))
  on conflict (id) do update set
    title = excluded.title, amount = excluded.amount, category = excluded.category, date = excluded.date,
    paid_by = excluded.paid_by, split_mode = excluded.split_mode, slip_path = excluded.slip_path
  where public.trip_expenses.trip_id = e_trip;

  -- Only remove people who left the split, so their Money entries go too
  -- while everyone else's stay linked.
  delete from public.trip_expense_shares x
  where x.expense_id = e_id
    and x.member_id not in (select (s ->> 'member_id')::uuid from jsonb_array_elements(shares) s);
  insert into public.trip_expense_shares (expense_id, trip_id, member_id, amount)
  select e_id, e_trip, (s ->> 'member_id')::uuid, (s ->> 'amount')::numeric
  from jsonb_array_elements(shares) s
  on conflict (expense_id, member_id) do update set amount = excluded.amount;
end;
$$;
revoke all on function public.save_trip_expense(jsonb, jsonb) from public, anon;
grant execute on function public.save_trip_expense(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------- Money link

-- "Add my share to Money": a normal Money entry of the person's own, tied to
-- the trip expense so it follows changes and goes away with it.
alter table public.money_entries add column trip_expense_id uuid
  references public.trip_expenses (id) on delete cascade;
create index money_entries_trip_expense on public.money_entries (trip_expense_id) where trip_expense_id is not null;
create unique index money_entries_one_per_trip_expense on public.money_entries (user_id, trip_expense_id)
  where trip_expense_id is not null;

-- Keeps linked Money entries in step with the share (someone else may edit
-- the split, so this can't rely on the person's own Money rights).
create or replace function public.trip_share_to_money()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare u uuid;
begin
  select user_id into u from public.trip_members
  where id = coalesce(new.member_id, old.member_id);
  if u is null then return null; end if;
  if tg_op = 'DELETE' or new.amount = 0 then
    delete from public.money_entries
    where user_id = u and trip_expense_id = coalesce(new.expense_id, old.expense_id);
  else
    update public.money_entries set amount = new.amount
    where user_id = u and trip_expense_id = new.expense_id and amount <> new.amount;
  end if;
  return null;
end;
$$;
revoke all on function public.trip_share_to_money() from public, anon, authenticated;
create trigger trip_share_to_money after update or delete on public.trip_expense_shares
  for each row execute function public.trip_share_to_money();

create or replace function public.trip_expense_date_to_money()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.money_entries set date = new.date
  where trip_expense_id = new.id and date <> new.date;
  return null;
end;
$$;
revoke all on function public.trip_expense_date_to_money() from public, anon, authenticated;
create trigger trip_expense_date_to_money after update of date on public.trip_expenses
  for each row execute function public.trip_expense_date_to_money();
