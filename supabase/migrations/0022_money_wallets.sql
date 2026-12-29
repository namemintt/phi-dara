-- Wallets: own money split by where it sits (a bank account, cash, …).
-- An entry can name a wallet or a card, not both. No wallet = as before.

create table public.money_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  color text,
  -- Balance before anything recorded here; the app shifts it when a balance is corrected.
  opening_balance numeric(12, 2) not null default 0,
  sort_order double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index money_wallets_user on public.money_wallets (user_id);

alter table public.money_entries add column wallet_id uuid;
alter table public.money_entries
  add constraint money_entries_wallet_fk foreign key (wallet_id, user_id)
  references public.money_wallets (id, user_id) on delete set null (wallet_id),
  add constraint money_entries_wallet_or_card check (wallet_id is null or card_id is null);
create index money_entries_wallet on public.money_entries (wallet_id) where wallet_id is not null;

-- What a bill is usually paid with.
alter table public.money_bills add column wallet_id uuid, add column card_id uuid;
alter table public.money_bills
  add constraint money_bills_wallet_fk foreign key (wallet_id, user_id)
  references public.money_wallets (id, user_id) on delete set null (wallet_id),
  add constraint money_bills_card_fk foreign key (card_id, user_id)
  references public.money_cards (id, user_id) on delete set null (card_id),
  add constraint money_bills_wallet_or_card check (wallet_id is null or card_id is null);
create index money_bills_wallet on public.money_bills (wallet_id) where wallet_id is not null;
create index money_bills_card on public.money_bills (card_id) where card_id is not null;

-- Card transfers can name the wallet on the own-money side; 'between' moves
-- money from wallet_id to to_wallet_id.
alter table public.money_transfers
  alter column card_id drop not null,
  add column wallet_id uuid,
  add column to_wallet_id uuid,
  drop constraint money_transfers_direction_check;
alter table public.money_transfers
  add constraint money_transfers_direction_check check (direction in ('from_card', 'to_card', 'between')),
  add constraint money_transfers_wallet_fk foreign key (wallet_id, user_id)
  references public.money_wallets (id, user_id) on delete cascade,
  add constraint money_transfers_to_wallet_fk foreign key (to_wallet_id, user_id)
  references public.money_wallets (id, user_id) on delete cascade,
  add constraint money_transfers_sides check (
    (direction <> 'between' and card_id is not null and to_wallet_id is null)
    or (direction = 'between' and card_id is null and wallet_id is not null
        and to_wallet_id is not null and wallet_id <> to_wallet_id)
  );
create index money_transfers_wallet on public.money_transfers (wallet_id) where wallet_id is not null;
create index money_transfers_to_wallet on public.money_transfers (to_wallet_id) where to_wallet_id is not null;

alter table public.money_wallets enable row level security;
create policy "own money wallets" on public.money_wallets
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- What each wallet holds now. Runs with the reader's own rights (RLS applies).
create view public.money_wallet_balances with (security_invoker = true) as
select
  w.id as wallet_id,
  w.opening_balance
    + coalesce((select sum(case when e.kind = 'income' then e.amount else -e.amount end)
                from public.money_entries e where e.wallet_id = w.id), 0)
    + coalesce((select sum(case when t.direction = 'from_card' then t.amount else -t.amount end)
                from public.money_transfers t where t.wallet_id = w.id), 0)
    + coalesce((select sum(t.amount) from public.money_transfers t where t.to_wallet_id = w.id), 0) as balance
from public.money_wallets w;

revoke all on public.money_wallets, public.money_wallet_balances from anon;
grant select, insert, update, delete on public.money_wallets to authenticated;
grant select on public.money_wallet_balances to authenticated;
