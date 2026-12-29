"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { MONEY_CHANGED, notifyMoneyChanged } from "@/lib/events";
import type { DateKey } from "@/lib/dates";
import {
  CARD_COLUMNS,
  TRANSFER_COLUMNS,
  WALLET_COLUMNS,
  normalizeCard,
  normalizeTransfer,
  normalizeWallet,
  toNumber,
  type MoneyCard,
  type MoneyTransfer,
  type MoneyWallet,
} from "@/lib/money";

type Res = PromiseLike<{ error: { message: string } | null }>;

/** Wallets and credit cards, what each holds or owes now, and the transfers between `from` and `to` (inclusive). */
export function useAccounts(from: DateKey, to: DateKey) {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [cards, setCards] = useState<MoneyCard[]>([]);
  const [owed, setOwed] = useState<Map<string, number>>(new Map());
  const [wallets, setWallets] = useState<MoneyWallet[]>([]);
  const [balances, setBalances] = useState<Map<string, number>>(new Map());
  const [transfers, setTransfers] = useState<MoneyTransfer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Any saved entry can change what a card owes.
  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(MONEY_CHANGED, reload);
    return () => window.removeEventListener(MONEY_CHANGED, reload);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    Promise.all([
      supabase.from("money_cards").select(CARD_COLUMNS).order("sort_order"),
      supabase.from("money_card_balances").select("card_id, owed"),
      supabase
        .from("money_transfers")
        .select(TRANSFER_COLUMNS)
        .gte("date", from)
        .lte("date", to)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("money_wallets").select(WALLET_COLUMNS).order("sort_order"),
      supabase.from("money_wallet_balances").select("wallet_id, balance"),
    ]).then(([c, b, tr, w, wb]) => {
      if (cancelled) return;
      const err = c.error ?? b.error ?? tr.error ?? w.error ?? wb.error;
      if (err) {
        setError(err.message);
        return;
      }
      setCards(((c.data ?? []) as MoneyCard[]).map(normalizeCard));
      setOwed(new Map(((b.data ?? []) as { card_id: string; owed: unknown }[]).map((x) => [x.card_id, toNumber(x.owed)])));
      setWallets(((w.data ?? []) as MoneyWallet[]).map(normalizeWallet));
      setBalances(new Map(((wb.data ?? []) as { wallet_id: string; balance: unknown }[]).map((x) => [x.wallet_id, toNumber(x.balance)])));
      setTransfers(((tr.data ?? []) as MoneyTransfer[]).map(normalizeTransfer));
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, from, to, reloadKey]);

  // Balances and amounts owed are added up by the database, so every save ends in a reload.
  const check = useCallback(async (res: Res) => {
    const { error } = await res;
    if (error) {
      setError(error.message);
      setReloadKey((k) => k + 1);
    } else {
      notifyMoneyChanged();
    }
  }, []);

  const saveCard = useCallback(
    (card: MoneyCard) => {
      setCards((list) => (list.some((c) => c.id === card.id) ? list.map((c) => (c.id === card.id ? card : c)) : [...list, card]));
      if (supabase) check(supabase.from("money_cards").upsert(card));
    },
    [supabase, check],
  );

  const saveWallet = useCallback(
    (wallet: MoneyWallet) => {
      setWallets((list) => (list.some((w) => w.id === wallet.id) ? list.map((w) => (w.id === wallet.id ? wallet : w)) : [...list, wallet]));
      if (supabase) check(supabase.from("money_wallets").upsert(wallet));
    },
    [supabase, check],
  );

  const saveTransfer = useCallback(
    (transfer: MoneyTransfer) => {
      setTransfers((list) =>
        [transfer, ...list.filter((x) => x.id !== transfer.id)]
          .filter((x) => x.date >= from && x.date <= to)
          .sort((a, b) => b.date.localeCompare(a.date)),
      );
      if (supabase) check(supabase.from("money_transfers").upsert(transfer));
    },
    [supabase, check, from, to],
  );

  const removeTransfer = useCallback(
    (id: string) => {
      setTransfers((list) => list.filter((x) => x.id !== id));
      if (supabase) check(supabase.from("money_transfers").delete().eq("id", id));
    },
    [supabase, check],
  );

  return { wallets, balances, cards, owed, transfers, error, clearError: () => setError(null), saveWallet, saveCard, saveTransfer, removeTransfer };
}

export type AccountsApi = ReturnType<typeof useAccounts>;
