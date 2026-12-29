-- Credit cards in Money. Spending on a card still counts as spending, but it
-- isn't taken from your own money until the card is paid. Transfers move money
-- between a card and your own money; they are never income or spending.

create table public.money_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  color text,
  credit_limit numeric(12, 2) check (credit_limit is null or credit_limit > 0),
  -- What was already owed when the card was added.
  opening_owed numeric(12, 2) not null default 0 check (opening_owed >= 0),
  sort_order double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index money_cards_user on public.money_cards (user_id);

-- Empty = paid with your own money, as every entry so far.
alter table public.money_entries add column card_id uuid;
alter table public.money_entries
  add constraint money_entries_card_fk foreign key (card_id, user_id)
  references public.money_cards (id, user_id) on delete set null (card_id),
  add constraint money_entries_card_expense check (card_id is null or kind = 'expense');
create index money_entries_card on public.money_entries (card_id) where card_id is not null;

create table public.money_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null,
  date date not null,
  -- from_card: card → own money (cash advance). to_card: paying the card.
  direction text not null check (direction in ('from_card', 'to_card')),
  amount numeric(12, 2) not null check (amount > 0),
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  foreign key (card_id, user_id) references public.money_cards (id, user_id) on delete cascade
);
create index money_transfers_user_date on public.money_transfers (user_id, date);
create index money_transfers_card on public.money_transfers (card_id);

alter table public.money_cards enable row level security;
alter table public.money_transfers enable row level security;
create policy "own money cards" on public.money_cards
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money transfers" on public.money_transfers
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- What each card owes now, over all time. Runs with the reader's own rights (RLS applies).
create view public.money_card_balances with (security_invoker = true) as
select
  c.id as card_id,
  c.opening_owed
    + coalesce((select sum(e.amount) from public.money_entries e where e.card_id = c.id), 0)
    + coalesce((select sum(case when t.direction = 'from_card' then t.amount else -t.amount end)
                from public.money_transfers t where t.card_id = c.id), 0) as owed
from public.money_cards c;

revoke all on public.money_cards, public.money_transfers, public.money_card_balances from anon;
grant select, insert, update, delete on public.money_cards, public.money_transfers to authenticated;
grant select on public.money_card_balances to authenticated;
