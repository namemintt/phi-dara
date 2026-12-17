import { addDays, fromKey, type DateKey } from "./dates";

export type Routine = { id: string; name: string; color: string | null; sort_order: number };
export type RoutineStep = {
  id: string;
  routine_id: string;
  name: string;
  note: string | null;
  /** 0 = Sunday … 6 = Saturday; empty = every day */
  weekdays: number[];
  sort_order: number;
};
export type Habit = { id: string; name: string; target_per_day: number; unit: string | null; sort_order: number };
export type ItemType = "step" | "habit";
export type Checkin = { item_type: ItemType; item_id: string; date: DateKey; count: number };

export const ROUTINE_COLORS = ["rose", "sage", "blue", "clay", "amber", "lilac"] as const;
export type RoutineColor = (typeof ROUTINE_COLORS)[number];

/** Background classes for a routine's colour key. */
export const routineBg: Record<RoutineColor, string> = {
  rose: "bg-selfcare",
  sage: "bg-sage",
  blue: "bg-work",
  clay: "bg-clay",
  amber: "bg-amber",
  lilac: "bg-lilac",
};
export const colorOf = (r: Routine): RoutineColor =>
  (ROUTINE_COLORS as readonly string[]).includes(r.color ?? "") ? (r.color as RoutineColor) : "rose";

/** Weekday numbers in display order, Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const weekdayOf = (date: DateKey) => fromKey(date).getDay();

export const stepRunsOn = (step: RoutineStep, date: DateKey) =>
  step.weekdays.length === 0 || step.weekdays.includes(weekdayOf(date));

export const checkinKey = (type: ItemType, id: string, date: DateKey) => `${type}:${id}:${date}`;

/**
 * Days in a row that met the target, counting back from today. If today
 * isn't met yet, the streak still stands from yesterday.
 */
export function habitStreak(habit: Habit, counts: Map<string, number>, today: DateKey, max = 365) {
  const met = (d: DateKey) => (counts.get(checkinKey("habit", habit.id, d)) ?? 0) >= habit.target_per_day;
  let day = met(today) ? today : addDays(today, -1);
  let streak = 0;
  while (streak < max && met(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}
