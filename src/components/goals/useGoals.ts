"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { addDays, toKey, type DateKey } from "@/lib/dates";
import { MONEY_CHANGED, TASKS_CHANGED, notifyMoneyChanged, notifyTasksChanged } from "@/lib/events";
import {
  GOAL_COLUMNS,
  LOG_COLUMNS,
  STEP_COLUMNS,
  normalizeGoal,
  normalizeLog,
  type Goal,
  type GoalLog,
  type GoalStep,
} from "@/lib/goals";
import { ENTRY_COLUMNS, normalizeEntry, type MoneyEntry } from "@/lib/money";
import { checkinKey, type Habit } from "@/lib/selfcare";
import type { Task } from "@/lib/tasks";

type Res = PromiseLike<{ error: { message: string } | null }>;
const STREAK_DAYS = 120;

/** Everything the Goals page (and Today's focus goal) needs. */
export function useGoals() {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [steps, setSteps] = useState<GoalStep[]>([]);
  const [logs, setLogs] = useState<GoalLog[]>([]);
  const [saved, setSaved] = useState<MoneyEntry[]>([]);
  const [taskDone, setTaskDone] = useState<Map<string, boolean>>(new Map());
  const [habits, setHabits] = useState<Habit[]>([]);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Ticking a goal's task in Tasks, or saving money elsewhere, moves the goal too.
  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(TASKS_CHANGED, reload);
    window.addEventListener(MONEY_CHANGED, reload);
    return () => {
      window.removeEventListener(TASKS_CHANGED, reload);
      window.removeEventListener(MONEY_CHANGED, reload);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    const today = toKey(new Date());
    Promise.all([
      supabase.from("goals").select(GOAL_COLUMNS).order("sort_order"),
      supabase.from("goal_steps").select(STEP_COLUMNS).order("sort_order"),
      supabase.from("goal_logs").select(LOG_COLUMNS).order("date", { ascending: false }),
      supabase.from("money_entries").select(ENTRY_COLUMNS).not("goal_id", "is", null).order("date", { ascending: false }),
      supabase.from("habits").select("id, name, target_per_day, unit, sort_order").order("sort_order"),
      supabase
        .from("checkins")
        .select("item_type, item_id, date, count")
        .eq("item_type", "habit")
        .gte("date", addDays(today, -STREAK_DAYS)),
    ]).then(async ([g, s, l, m, h, c]) => {
      if (cancelled) return;
      const err = g.error ?? s.error ?? l.error ?? m.error ?? h.error ?? c.error;
      if (err) {
        setError(err.message);
        return;
      }
      const stepList = (s.data ?? []) as GoalStep[];
      const ids = stepList.map((x) => x.task_id).filter((x): x is string => Boolean(x));
      const done = new Map<string, boolean>();
      if (ids.length) {
        const { data } = await supabase.from("tasks").select("id, done_at").in("id", ids);
        if (cancelled) return;
        for (const t of (data ?? []) as Pick<Task, "id" | "done_at">[]) done.set(t.id, Boolean(t.done_at));
      }
      const cm = new Map<string, number>();
      for (const x of (c.data ?? []) as { item_type: "habit"; item_id: string; date: DateKey; count: number }[]) {
        cm.set(checkinKey(x.item_type, x.item_id, x.date), x.count);
      }
      setGoals(((g.data ?? []) as Goal[]).map(normalizeGoal));
      setSteps(stepList);
      setLogs(((l.data ?? []) as GoalLog[]).map(normalizeLog));
      setSaved(((m.data ?? []) as MoneyEntry[]).map(normalizeEntry));
      setTaskDone(done);
      setHabits((h.data ?? []) as Habit[]);
      setCounts(cm);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, reloadKey]);

  const check = useCallback(async (res: Res) => {
    const { error } = await res;
    if (error) {
      setError(error.message);
      setReloadKey((k) => k + 1);
      return false;
    }
    return true;
  }, []);

  /** A task for a dated step, so it shows in Tasks, Today and Calendar. */
  const taskFor = (title: string, date: DateKey, projectId: string | null) => ({
    id: crypto.randomUUID(),
    title: title.slice(0, 500),
    date,
    time: null,
    priority: "none",
    done_at: null,
    sort_order: Date.now() / 1e6,
    project_id: projectId,
  });

  const addGoal = useCallback(
    async (goal: Goal, newSteps: { title: string; due_date: DateKey | null }[]) => {
      if (!supabase) return;
      setGoals((list) => [...list, goal]);
      if (!(await check(supabase.from("goals").insert(goal)))) return;
      if (newSteps.length) {
        const rows: GoalStep[] = [];
        const tasks = [];
        for (const [i, st] of newSteps.entries()) {
          const task = st.due_date ? taskFor(st.title, st.due_date, goal.project_id) : null;
          if (task) tasks.push(task);
          rows.push({ id: crypto.randomUUID(), goal_id: goal.id, title: st.title, due_date: st.due_date, task_id: task?.id ?? null, done_at: null, sort_order: i });
        }
        if (tasks.length && !(await check(supabase.from("tasks").insert(tasks)))) return;
        setSteps((list) => [...list, ...rows]);
        await check(supabase.from("goal_steps").insert(rows));
        if (tasks.length) notifyTasksChanged();
      }
    },
    [supabase, check],
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Omit<Goal, "id">>) => {
      setGoals((list) =>
        list.map((g) => {
          if (g.id === id) return { ...g, ...patch };
          // Only one goal sits on Today at a time.
          if (patch.pinned) return { ...g, pinned: false };
          return g;
        }),
      );
      if (!supabase) return;
      (async () => {
        if (patch.pinned) await check(supabase.from("goals").update({ pinned: false }).neq("id", id).eq("pinned", true));
        await check(supabase.from("goals").update(patch).eq("id", id));
      })();
    },
    [supabase, check],
  );

  const removeGoal = useCallback(
    (id: string) => {
      setGoals((list) => list.filter((g) => g.id !== id));
      setSteps((list) => list.filter((s) => s.goal_id !== id));
      // Its steps go with it; tasks and saved money stay.
      if (supabase) check(supabase.from("goals").delete().eq("id", id));
    },
    [supabase, check],
  );

  const addStep = useCallback(
    async (goal: Goal, title: string, due: DateKey | null) => {
      if (!supabase) return;
      const task = due ? taskFor(title, due, goal.project_id) : null;
      const step: GoalStep = {
        id: crypto.randomUUID(),
        goal_id: goal.id,
        title,
        due_date: due,
        task_id: task?.id ?? null,
        done_at: null,
        sort_order: Math.max(0, ...steps.filter((s) => s.goal_id === goal.id).map((s) => s.sort_order)) + 1,
      };
      setSteps((list) => [...list, step]);
      if (task) {
        setTaskDone((m) => new Map(m).set(task.id, false));
        if (!(await check(supabase.from("tasks").insert(task)))) return;
        notifyTasksChanged();
      }
      await check(supabase.from("goal_steps").insert(step));
    },
    [supabase, check, steps],
  );

  const toggleStep = useCallback(
    (step: GoalStep, done: boolean) => {
      const at = done ? new Date().toISOString() : null;
      setSteps((list) => list.map((s) => (s.id === step.id ? { ...s, done_at: at } : s)));
      if (step.task_id) setTaskDone((m) => new Map(m).set(step.task_id!, done));
      if (!supabase) return;
      check(supabase.from("goal_steps").update({ done_at: at }).eq("id", step.id));
      if (step.task_id) {
        check(supabase.from("tasks").update({ done_at: at }).eq("id", step.task_id)).then((ok) => ok && notifyTasksChanged());
      }
    },
    [supabase, check],
  );

  const removeStep = useCallback(
    (step: GoalStep) => {
      setSteps((list) => list.filter((s) => s.id !== step.id));
      if (!supabase) return;
      (async () => {
        await check(supabase.from("goal_steps").delete().eq("id", step.id));
        // The task was made for this step, so it goes too.
        if (step.task_id && (await check(supabase.from("tasks").delete().eq("id", step.task_id)))) notifyTasksChanged();
      })();
    },
    [supabase, check],
  );

  const addSaving = useCallback(
    async (goal: Goal, amount: number, date: DateKey, withdraw = false) => {
      const entry: MoneyEntry = {
        id: crypto.randomUUID(),
        date,
        // Saving moves money out of what's left to spend; taking it back moves it in.
        kind: withdraw ? "income" : "expense",
        amount,
        category_id: null,
        note: `${withdraw ? "From" : "Saved to"} ${goal.title}`.slice(0, 200),
        bill_id: null,
        goal_id: goal.id,
      };
      setSaved((list) => [entry, ...list]);
      if (supabase && (await check(supabase.from("money_entries").insert(entry)))) notifyMoneyChanged();
    },
    [supabase, check],
  );

  const addLog = useCallback(
    (goal: Goal, value: number, date: DateKey) => {
      const log: GoalLog = { id: crypto.randomUUID(), goal_id: goal.id, date, value, note: null };
      setLogs((list) => [log, ...list]);
      if (supabase) check(supabase.from("goal_logs").insert(log));
    },
    [supabase, check],
  );

  return {
    goals,
    steps,
    logs,
    saved,
    taskDone,
    habits,
    counts,
    loaded,
    error,
    clearError: () => setError(null),
    addGoal,
    updateGoal,
    removeGoal,
    addStep,
    toggleStep,
    removeStep,
    addSaving,
    addLog,
  };
}

export type GoalsApi = ReturnType<typeof useGoals>;
