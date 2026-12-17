"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { MONEY_CHANGED, notifyMoneyChanged } from "@/lib/events";
import type { DateKey } from "@/lib/dates";
import {
  BILL_COLUMNS,
  CATEGORY_COLUMNS,
  DEFAULT_CATEGORIES,
  ENTRY_COLUMNS,
  normalizeBill,
  normalizeCategory,
  normalizeEntry,
  type MoneyBill,
  type MoneyCategory,
  type MoneyEntry,
} from "@/lib/money";

type Res = PromiseLike<{ error: { message: string } | null }>;

/**
 * Categories, bills and the entries between `from` and `to` (inclusive).
 * Changes show at once and are saved in the background.
 */
export function useMoney(from: DateKey, to: DateKey, { seed = false }: { seed?: boolean } = {}) {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [categories, setCategories] = useState<MoneyCategory[]>([]);
  const [bills, setBills] = useState<MoneyBill[]>([]);
  const [entries, setEntries] = useState<MoneyEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const seeding = useRef(false);

  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(MONEY_CHANGED, reload);
    return () => window.removeEventListener(MONEY_CHANGED, reload);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    Promise.all([
      supabase.from("money_categories").select(CATEGORY_COLUMNS).order("sort_order"),
      supabase.from("money_bills").select(BILL_COLUMNS).order("due_day"),
      supabase
        .from("money_entries")
        .select(ENTRY_COLUMNS)
        .gte("date", from)
        .lte("date", to)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]).then(async ([c, b, e]) => {
      if (cancelled) return;
      const err = c.error ?? b.error ?? e.error;
      if (err) {
        setError(err.message);
        return;
      }
      let cats = ((c.data ?? []) as MoneyCategory[]).map(normalizeCategory);
      // First visit: give them a starter set of categories.
      if (seed && cats.length === 0 && !seeding.current) {
        seeding.current = true;
        const rows = DEFAULT_CATEGORIES.map((d, i) => ({
          id: crypto.randomUUID(),
          ...d,
          monthly_budget: null,
          sort_order: i,
          archived_at: null,
        }));
        const { error } = await supabase.from("money_categories").insert(rows);
        if (cancelled) return;
        if (error) setError(error.message);
        else cats = rows;
      }
      setCategories(cats);
      setBills(((b.data ?? []) as MoneyBill[]).map(normalizeBill));
      setEntries(((e.data ?? []) as MoneyEntry[]).map(normalizeEntry));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, from, to, seed, reloadKey]);

  const check = useCallback(async (res: Res) => {
    const { error } = await res;
    if (error) {
      setError(error.message);
      setReloadKey((k) => k + 1);
    } else {
      // Let the other parts of the page (Today chip, bell) catch up.
      notifyMoneyChanged();
    }
  }, []);

  const inRange = useCallback((d: DateKey) => d >= from && d <= to, [from, to]);

  const addEntry = useCallback(
    (input: Omit<MoneyEntry, "id">) => {
      const entry: MoneyEntry = { id: crypto.randomUUID(), ...input };
      if (inRange(entry.date)) {
        setEntries((list) => [entry, ...list].sort((a, b) => b.date.localeCompare(a.date)));
      }
      if (supabase) check(supabase.from("money_entries").insert(entry));
      return entry;
    },
    [supabase, check, inRange],
  );

  const updateEntry = useCallback(
    (id: string, patch: Partial<Omit<MoneyEntry, "id">>) => {
      setEntries((list) =>
        list
          .map((e) => (e.id === id ? { ...e, ...patch } : e))
          .filter((e) => inRange(e.date))
          .sort((a, b) => b.date.localeCompare(a.date)),
      );
      if (supabase) check(supabase.from("money_entries").update(patch).eq("id", id));
    },
    [supabase, check, inRange],
  );

  const removeEntry = useCallback(
    (id: string) => {
      setEntries((list) => list.filter((e) => e.id !== id));
      if (supabase) check(supabase.from("money_entries").delete().eq("id", id));
    },
    [supabase, check],
  );

  const saveCategory = useCallback(
    (cat: MoneyCategory) => {
      setCategories((list) =>
        list.some((c) => c.id === cat.id) ? list.map((c) => (c.id === cat.id ? cat : c)) : [...list, cat],
      );
      if (supabase) check(supabase.from("money_categories").upsert(cat));
    },
    [supabase, check],
  );

  const saveBill = useCallback(
    (bill: MoneyBill) => {
      setBills((list) =>
        (list.some((b) => b.id === bill.id) ? list.map((b) => (b.id === bill.id ? bill : b)) : [...list, bill]).sort(
          (a, b) => a.due_day - b.due_day,
        ),
      );
      if (supabase) check(supabase.from("money_bills").upsert(bill));
    },
    [supabase, check],
  );

  const removeBill = useCallback(
    (id: string) => {
      setBills((list) => list.filter((b) => b.id !== id));
      // Past payments stay as expenses; they just lose the link.
      if (supabase) check(supabase.from("money_bills").delete().eq("id", id));
    },
    [supabase, check],
  );

  return {
    categories,
    bills,
    entries,
    loaded,
    error,
    clearError: () => setError(null),
    addEntry,
    updateEntry,
    removeEntry,
    saveCategory,
    saveBill,
    removeBill,
  };
}

export type MoneyApi = ReturnType<typeof useMoney>;
