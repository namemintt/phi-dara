import { fromKey, type DateKey } from "@/lib/dates";

/** Whole days from today to the due date (negative = late). */
export function daysUntil(due: DateKey, today: DateKey) {
  return Math.round((fromKey(due).getTime() - fromKey(today).getTime()) / 86_400_000);
}
