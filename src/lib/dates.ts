// Dates are handled as local "YYYY-MM-DD" keys, the same format as the
// Postgres `date` column, so no time zone shifts creep in.

export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

/** Weeks start on Monday. */
export function startOfWeek(key: DateKey): DateKey {
  const d = fromKey(key);
  const offset = (d.getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function weekDays(key: DateKey): DateKey[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Six full weeks covering the month of `key`, Monday first. */
export function monthGrid(key: DateKey): DateKey[] {
  const d = fromKey(key);
  const first = toKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function sameMonth(a: DateKey, b: DateKey) {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function formatDate(key: DateKey, opts: Intl.DateTimeFormatOptions) {
  return fromKey(key).toLocaleDateString("en-US", opts);
}

/** "14:30:00" → "2:30 PM" */
export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  return `${((h + 11) % 12) + 1}:${pad(m)} ${suffix}`;
}
