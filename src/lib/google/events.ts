import { addDays, toKey, type DateKey } from "@/lib/dates";

/** A Google Calendar event as the API route sends it. */
export type GoogleEvent = {
  id: string;
  title: string;
  /** all-day: "YYYY-MM-DD"; timed: ISO date-time with offset */
  start: string;
  /** all-day: the day AFTER the last day (Google's rule); timed: ISO date-time */
  end: string;
  allDay: boolean;
  link: string | null;
  calendar: string;
};

/** One event on one day, in the viewer's own time zone. */
export type DayEvent = {
  event: GoogleEvent;
  date: DateKey;
  /** "HH:MM" local start time, or null for all-day (or for the later days of a long event) */
  time: string | null;
  endTime: string | null;
};

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Spreads events over the days they touch, keyed by local date. */
export function eventsByDay(events: GoogleEvent[]): Map<DateKey, DayEvent[]> {
  const map = new Map<DateKey, DayEvent[]>();
  const put = (e: DayEvent) => map.set(e.date, [...(map.get(e.date) ?? []), e]);
  for (const ev of events) {
    if (ev.allDay) {
      // Cap long spans so a bad event can't loop for years.
      for (let d = ev.start, i = 0; d < ev.end && i < 366; d = addDays(d, 1), i++) {
        put({ event: ev, date: d, time: null, endTime: null });
      }
      continue;
    }
    const start = new Date(ev.start);
    const end = new Date(ev.end);
    const first = toKey(start);
    // An event ending exactly at midnight doesn't touch the next day.
    const lastMoment = new Date(Math.max(start.getTime(), end.getTime() - 1));
    const last = toKey(lastMoment);
    for (let d = first, i = 0; d <= last && i < 366; d = addDays(d, 1), i++) {
      put({
        event: ev,
        date: d,
        time: d === first ? hhmm(start) : null,
        endTime: d === last ? hhmm(end) : null,
      });
    }
  }
  for (const list of map.values()) {
    list.sort((a, b) => (a.time ?? "").localeCompare(b.time ?? "") || a.event.title.localeCompare(b.event.title));
  }
  return map;
}
