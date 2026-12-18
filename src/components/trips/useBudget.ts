"use client";

import { useCallback, useEffect, useState } from "react";
import {
  EXPENSE_COLUMNS,
  SETTLEMENT_COLUMNS,
  SHARE_COLUMNS,
  normalizeExpense,
  normalizeSettlement,
  normalizeShare,
  type ExpenseShare,
  type Settlement,
  type TripExpense,
} from "@/lib/tripBudget";
import { useTrip } from "./TripProvider";

const TRAVEL = "Travel";

/** Expenses, splits and settle-ups of the open trip, plus which of my shares are in Money. */
export function useBudget() {
  const api = useTrip();
  const { supabase, id, me, report } = api;
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [shares, setShares] = useState<ExpenseShare[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  // trip expense id → my Money entry id
  const [inMoney, setInMoney] = useState<Map<string, string>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      const [e, s, st] = await Promise.all([
        supabase.from("trip_expenses").select(EXPENSE_COLUMNS).eq("trip_id", id).order("date").order("created_at"),
        supabase.from("trip_expense_shares").select(SHARE_COLUMNS).eq("trip_id", id),
        supabase.from("trip_settlements").select(SETTLEMENT_COLUMNS).eq("trip_id", id).order("created_at"),
      ]);
      if (cancelled) return;
      const err = e.error ?? s.error ?? st.error;
      if (err) return report(err.message);
      const list = ((e.data ?? []) as TripExpense[]).map(normalizeExpense);
      let linked = new Map<string, string>();
      if (list.length) {
        const m = await supabase
          .from("money_entries")
          .select("id, trip_expense_id")
          .in(
            "trip_expense_id",
            list.map((x) => x.id),
          );
        if (cancelled) return;
        linked = new Map(((m.data ?? []) as { id: string; trip_expense_id: string }[]).map((r) => [r.trip_expense_id, r.id]));
      }
      setExpenses(list);
      setShares(((s.data ?? []) as ExpenseShare[]).map(normalizeShare));
      setSettlements(((st.data ?? []) as Settlement[]).map(normalizeSettlement));
      setInMoney(linked);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, id, reloadKey, report]);

  // Friends add expenses too: refresh when coming back to the tab.
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);

  /** My "Travel" expense category in Money, made the first time it's needed. */
  const travelCategory = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase
      .from("money_categories")
      .select("id")
      .eq("kind", "expense")
      .ilike("name", TRAVEL)
      .is("archived_at", null)
      .limit(1);
    if (data?.length) return data[0].id as string;
    const row = { id: crypto.randomUUID(), kind: "expense", name: TRAVEL, color: "blue", sort_order: Date.now() };
    const { error } = await supabase.from("money_categories").insert(row);
    return error ? null : row.id;
  }, [supabase]);

  /** Puts my share of an expense into Money, or takes it out. */
  const setMyMoney = useCallback(
    async (expense: TripExpense, myShare: number, on: boolean) => {
      if (!supabase) return;
      const existing = inMoney.get(expense.id);
      if (!on || myShare <= 0) {
        if (existing) {
          await supabase.from("money_entries").delete().eq("id", existing);
          setInMoney((m) => {
            const n = new Map(m);
            n.delete(expense.id);
            return n;
          });
        }
        return;
      }
      if (existing) return; // amount and date follow the trip on their own
      const category_id = await travelCategory();
      const row = {
        id: crypto.randomUUID(),
        date: expense.date,
        kind: "expense",
        amount: myShare,
        category_id,
        note: `${api.trip?.name ?? "Trip"} · ${expense.title}`.slice(0, 200),
        trip_expense_id: expense.id,
      };
      const { error } = await supabase.from("money_entries").insert(row);
      if (error) return report(error.message);
      setInMoney((m) => new Map(m).set(expense.id, row.id));
    },
    [supabase, inMoney, travelCategory, api.trip?.name, report],
  );

  const myMember = api.members.find((m) => m.user_id === me) ?? null;

  /** Saves an expense with its split (all or nothing), then my Money choice. */
  const saveExpense = useCallback(
    async (expense: TripExpense, split: { member_id: string; amount: number }[], addToMoney: boolean) => {
      if (!supabase) return false;
      const { error } = await supabase.rpc("save_trip_expense", { expense, shares: split });
      if (error) {
        report(error.message);
        return false;
      }
      const rows = split.map((s) => ({ ...s, expense_id: expense.id, trip_id: id }));
      setExpenses((list) => (list.some((x) => x.id === expense.id) ? list.map((x) => (x.id === expense.id ? expense : x)) : [...list, expense]));
      setShares((list) => [...list.filter((s) => s.expense_id !== expense.id), ...rows]);
      const mine = myMember ? (split.find((s) => s.member_id === myMember.id)?.amount ?? 0) : 0;
      await setMyMoney(expense, mine, addToMoney);
      return true;
    },
    [supabase, id, report, myMember, setMyMoney],
  );

  const removeExpense = useCallback(
    async (expense: TripExpense) => {
      if (!supabase) return;
      setExpenses((list) => list.filter((x) => x.id !== expense.id));
      setShares((list) => list.filter((s) => s.expense_id !== expense.id));
      // Money entries tied to it go with it (database cascade).
      setInMoney((m) => {
        const n = new Map(m);
        n.delete(expense.id);
        return n;
      });
      const { error } = await supabase.from("trip_expenses").delete().eq("id", expense.id);
      if (error) {
        report(error.message);
        reload();
        return;
      }
      if (expense.slip_path) api.removePhoto(expense.slip_path);
    },
    [supabase, report, reload, api],
  );

  const addSettlement = useCallback(
    async (from: string, to: string, amount: number) => {
      if (!supabase) return;
      const row: Settlement = { id: crypto.randomUUID(), trip_id: id, from_member: from, to_member: to, amount, created_at: new Date().toISOString() };
      setSettlements((list) => [...list, row]);
      const { created_at: _, ...insert } = row;
      void _;
      const { error } = await supabase.from("trip_settlements").insert(insert);
      if (error) {
        report(error.message);
        reload();
      }
    },
    [supabase, id, report, reload],
  );

  const removeSettlement = useCallback(
    async (sid: string) => {
      if (!supabase) return;
      setSettlements((list) => list.filter((s) => s.id !== sid));
      const { error } = await supabase.from("trip_settlements").delete().eq("id", sid);
      if (error) {
        report(error.message);
        reload();
      }
    },
    [supabase, report, reload],
  );

  return { loaded, expenses, shares, settlements, inMoney, myMember, saveExpense, removeExpense, addSettlement, removeSettlement, setMyMoney };
}

export type BudgetApi = ReturnType<typeof useBudget>;
