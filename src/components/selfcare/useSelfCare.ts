"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { DateKey } from "@/lib/dates";
import {
  checkinKey,
  type Checkin,
  type Habit,
  type ItemType,
  type Routine,
  type RoutineStep,
} from "@/lib/selfcare";

type Data = {
  routines: Routine[];
  steps: RoutineStep[];
  habits: Habit[];
  counts: Map<string, number>;
  themes: Map<DateKey, string>;
};

const empty: Data = { routines: [], steps: [], habits: [], counts: new Map(), themes: new Map() };
const nextOrder = (list: { sort_order: number }[]) => Math.max(0, ...list.map((x) => x.sort_order)) + 1;

/**
 * Routines, steps, habits, the check-ins from `historyFrom` to `to` (for
 * streaks and the week strip) and the day themes from `from` to `to`.
 * Changes show at once and are saved in the background.
 */
export function useSelfCare(from: DateKey, to: DateKey, historyFrom: DateKey) {
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<Data>(empty);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from("routines").select("id, name, color, sort_order").order("sort_order"),
      supabase.from("routine_steps").select("id, routine_id, name, note, weekdays, sort_order").order("sort_order"),
      supabase.from("habits").select("id, name, target_per_day, unit, sort_order").order("sort_order"),
      supabase.from("checkins").select("item_type, item_id, date, count").gte("date", historyFrom).lte("date", to),
      supabase.from("day_notes").select("date, theme_label").gte("date", from).lte("date", to),
    ]).then(([r, s, h, c, n]) => {
      if (cancelled) return;
      const err = r.error ?? s.error ?? h.error ?? c.error ?? n.error;
      if (err) {
        setError(err.message);
        return;
      }
      const counts = new Map<string, number>();
      for (const x of (c.data ?? []) as Checkin[]) counts.set(checkinKey(x.item_type, x.item_id, x.date), x.count);
      const themes = new Map<DateKey, string>();
      for (const x of n.data ?? []) if (x.theme_label) themes.set(x.date, x.theme_label);
      setData({
        routines: (r.data ?? []) as Routine[],
        steps: (s.data ?? []) as RoutineStep[],
        habits: (h.data ?? []) as Habit[],
        counts,
        themes,
      });
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, from, to, historyFrom, reloadKey]);

  const check = useCallback(
    async (res: PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await res;
      if (error) {
        setError(error.message);
        setReloadKey((k) => k + 1);
      }
    },
    [],
  );

  // Check-ins ---------------------------------------------------------------
  const setCount = useCallback(
    (type: ItemType, id: string, date: DateKey, count: number) => {
      setData((d) => {
        const counts = new Map(d.counts);
        if (count > 0) counts.set(checkinKey(type, id, date), count);
        else counts.delete(checkinKey(type, id, date));
        return { ...d, counts };
      });
      const match = { item_type: type, item_id: id, date };
      return check(
        count > 0
          ? supabase.from("checkins").upsert({ ...match, count }, { onConflict: "user_id,item_type,item_id,date" })
          : supabase.from("checkins").delete().match(match),
      );
    },
    [supabase, check],
  );

  // Day theme -----------------------------------------------------------------
  const setTheme = useCallback(
    (date: DateKey, label: string) => {
      const clean = label.trim().slice(0, 80);
      setData((d) => {
        const themes = new Map(d.themes);
        if (clean) themes.set(date, clean);
        else themes.delete(date);
        return { ...d, themes };
      });
      return check(
        clean
          ? supabase.from("day_notes").upsert({ date, theme_label: clean }, { onConflict: "user_id,date" })
          : supabase.from("day_notes").delete().eq("date", date),
      );
    },
    [supabase, check],
  );

  // Routines ------------------------------------------------------------------
  const addRoutine = useCallback(
    (name: string, color: string) => {
      const routine: Routine = { id: crypto.randomUUID(), name, color, sort_order: nextOrder(data.routines) };
      setData((d) => ({ ...d, routines: [...d.routines, routine] }));
      check(supabase.from("routines").insert(routine));
      return routine.id;
    },
    [supabase, check, data.routines],
  );

  const updateRoutine = useCallback(
    (id: string, patch: Partial<Omit<Routine, "id">>) => {
      setData((d) => ({ ...d, routines: d.routines.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
      return check(supabase.from("routines").update(patch).eq("id", id));
    },
    [supabase, check],
  );

  const removeRoutine = useCallback(
    async (id: string) => {
      const stepIds = data.steps.filter((s) => s.routine_id === id).map((s) => s.id);
      setData((d) => ({
        ...d,
        routines: d.routines.filter((r) => r.id !== id),
        steps: d.steps.filter((s) => s.routine_id !== id),
      }));
      // Steps go with the routine (on delete cascade); clear their ticks too.
      if (stepIds.length) await check(supabase.from("checkins").delete().eq("item_type", "step").in("item_id", stepIds));
      return check(supabase.from("routines").delete().eq("id", id));
    },
    [supabase, check, data.steps],
  );

  // Steps ---------------------------------------------------------------------
  const addStep = useCallback(
    (routineId: string, name: string, note: string | null, weekdays: number[]) => {
      const siblings = data.steps.filter((s) => s.routine_id === routineId);
      const step: RoutineStep = {
        id: crypto.randomUUID(),
        routine_id: routineId,
        name,
        note,
        weekdays,
        sort_order: nextOrder(siblings),
      };
      setData((d) => ({ ...d, steps: [...d.steps, step] }));
      return check(supabase.from("routine_steps").insert(step));
    },
    [supabase, check, data.steps],
  );

  const updateStep = useCallback(
    (id: string, patch: Partial<Omit<RoutineStep, "id" | "routine_id">>) => {
      setData((d) => ({ ...d, steps: d.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
      return check(supabase.from("routine_steps").update(patch).eq("id", id));
    },
    [supabase, check],
  );

  const removeStep = useCallback(
    async (id: string) => {
      setData((d) => ({ ...d, steps: d.steps.filter((s) => s.id !== id) }));
      await check(supabase.from("checkins").delete().eq("item_type", "step").eq("item_id", id));
      return check(supabase.from("routine_steps").delete().eq("id", id));
    },
    [supabase, check],
  );

  // Habits --------------------------------------------------------------------
  const addHabit = useCallback(
    (name: string, target: number, unit: string | null) => {
      const habit: Habit = { id: crypto.randomUUID(), name, target_per_day: target, unit, sort_order: nextOrder(data.habits) };
      setData((d) => ({ ...d, habits: [...d.habits, habit] }));
      return check(supabase.from("habits").insert(habit));
    },
    [supabase, check, data.habits],
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Omit<Habit, "id">>) => {
      setData((d) => ({ ...d, habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
      return check(supabase.from("habits").update(patch).eq("id", id));
    },
    [supabase, check],
  );

  const removeHabit = useCallback(
    async (id: string) => {
      setData((d) => ({ ...d, habits: d.habits.filter((h) => h.id !== id) }));
      await check(supabase.from("checkins").delete().eq("item_type", "habit").eq("item_id", id));
      return check(supabase.from("habits").delete().eq("id", id));
    },
    [supabase, check],
  );

  return {
    ...data,
    loaded,
    error,
    clearError: () => setError(null),
    count: (type: ItemType, id: string, date: DateKey) => data.counts.get(checkinKey(type, id, date)) ?? 0,
    setCount,
    setTheme,
    addRoutine,
    updateRoutine,
    removeRoutine,
    addStep,
    updateStep,
    removeStep,
    addHabit,
    updateHabit,
    removeHabit,
  };
}

export type SelfCareApi = ReturnType<typeof useSelfCare>;
