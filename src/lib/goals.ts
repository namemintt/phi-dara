import { fromKey, type DateKey } from "./dates";
import type { MoneyEntry } from "./money";

export type GoalKind = "steps" | "money" | "number";

export type Goal = {
  id: string;
  title: string;
  why: string | null;
  kind: GoalKind;
  target_value: number | null;
  unit: string | null;
  target_date: DateKey | null;
  habit_id: string | null;
  project_id: string | null;
  pinned: boolean;
  done_at: string | null;
  sort_order: number;
};

export type GoalStep = {
  id: string;
  goal_id: string;
  title: string;
  due_date: DateKey | null;
  task_id: string | null;
  done_at: string | null;
  sort_order: number;
};

export type GoalLog = { id: string; goal_id: string; date: DateKey; value: number; note: string | null };

export const GOAL_COLUMNS = "id, title, why, kind, target_value, unit, target_date, habit_id, project_id, pinned, done_at, sort_order";
export const STEP_COLUMNS = "id, goal_id, title, due_date, task_id, done_at, sort_order";
export const LOG_COLUMNS = "id, goal_id, date, value, note";

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
export const normalizeGoal = (g: Goal): Goal => ({ ...g, target_value: num(g.target_value) });
export const normalizeLog = (l: GoalLog): GoalLog => ({ ...l, value: Number(l.value) });

/** A step counts as done when its task is done (if it has one), else by its own tick. */
export function stepDone(step: GoalStep, taskDone: Map<string, boolean>) {
  if (step.task_id && taskDone.has(step.task_id)) return taskDone.get(step.task_id)!;
  return Boolean(step.done_at);
}

export type Progress = { current: number; target: number | null; ratio: number | null };

export function goalProgress(
  goal: Goal,
  steps: GoalStep[],
  logs: GoalLog[],
  saved: MoneyEntry[],
  taskDone: Map<string, boolean> = new Map(),
): Progress {
  if (goal.kind === "steps") {
    const mine = steps.filter((s) => s.goal_id === goal.id);
    const done = mine.filter((s) => stepDone(s, taskDone)).length;
    return { current: done, target: mine.length, ratio: mine.length ? done / mine.length : null };
  }
  const current =
    goal.kind === "money"
      ? saved.filter((e) => e.goal_id === goal.id).reduce((s, e) => s + (e.kind === "expense" ? e.amount : -e.amount), 0)
      : logs.filter((l) => l.goal_id === goal.id).reduce((s, l) => s + l.value, 0);
  const target = goal.target_value;
  return { current, target, ratio: target ? Math.max(0, current) / target : null };
}

/** Whole months from `today` to `target` (at least 1). */
export function monthsLeft(today: DateKey, target: DateKey) {
  const a = fromKey(today);
  const b = fromKey(target);
  // Counting this month too: Dec 17 → Jun 30 is 7 months to save in.
  const m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() >= a.getDate() ? 0 : 1);
  return Math.max(1, m + 1);
}

/** How much to put aside each month to reach a money goal on time. */
export function perMonth(goal: Goal, p: Progress, today: DateKey) {
  if (goal.kind !== "money" || !p.target || !goal.target_date || goal.target_date < today) return null;
  const left = p.target - p.current;
  if (left <= 0) return 0;
  return Math.ceil(left / monthsLeft(today, goal.target_date));
}
