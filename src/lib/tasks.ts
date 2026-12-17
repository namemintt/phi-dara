import type { DateKey } from "./dates";

export type Priority = "high" | "medium" | "low" | "none";
export const PRIORITIES: Priority[] = ["high", "medium", "low", "none"];

export type Task = {
  id: string;
  title: string;
  /** null only for a project task that isn't scheduled yet */
  date: DateKey | null;
  time: string | null;
  priority: Priority;
  done_at: string | null;
  sort_order: number;
  project_id: string | null;
  /** copied to the "Phi Dara" calendar in Google */
  google_sync?: boolean;
};

export const TASK_COLUMNS = "id, title, date, time, priority, done_at, sort_order, project_id, google_sync";

export const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2, none: 3 };

/** Tailwind classes for the priority dot / bar colour. */
export const priorityBg: Record<Priority, string> = {
  high: "bg-clay",
  medium: "bg-amber",
  low: "bg-work",
  none: "bg-muted/40",
};

/** Timed tasks first, by time; then the rest in their saved order. */
export function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return a.sort_order - b.sort_order;
  });
}

/**
 * Sort key for a task placed into a day: right after the last untimed task of
 * the same or higher priority, so lists read high → low unless dragged.
 */
export function sortOrderFor(priority: Priority, dayTasks: Task[]): number {
  const untimed = sortTasks(dayTasks.filter((t) => !t.time));
  if (!untimed.length) return 0;
  const rank = priorityRank[priority];
  let idx = -1;
  untimed.forEach((t, i) => {
    if (priorityRank[t.priority] <= rank) idx = i;
  });
  if (idx === -1) return untimed[0].sort_order - 1;
  const next = untimed[idx + 1];
  return next ? (untimed[idx].sort_order + next.sort_order) / 2 : untimed[idx].sort_order + 1;
}

export const isOverdue = (t: Task, today: DateKey) => !t.done_at && t.date !== null && t.date < today;
