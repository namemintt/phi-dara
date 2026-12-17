import { addDays, type DateKey } from "@/lib/dates";

/** Narrowest write scope: the app may only manage calendars it created itself. */
export const GOOGLE_WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";

export type PushableTask = {
  id: string;
  title: string;
  date: DateKey | null;
  time: string | null;
  done_at: string | null;
};

const EVENT_MINUTES = 60;

/** "YYYY-MM-DDTHH:MM:00" plus minutes, without time-zone shifts. */
export function addMinutesLocal(date: DateKey, time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  const day = addDays(date, Math.floor(total / 1440));
  const rest = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(rest / 60)).padStart(2, "0");
  const mm = String(rest % 60).padStart(2, "0");
  return `${day}T${hh}:${mm}:00`;
}

/** The Google event body for a dated task. */
export function eventForTask(task: PushableTask & { date: DateKey }, timeZone: string) {
  const time = task.time?.slice(0, 5);
  const when = time
    ? {
        start: { dateTime: `${task.date}T${time}:00`, timeZone },
        end: { dateTime: addMinutesLocal(task.date, time, EVENT_MINUTES), timeZone },
      }
    : { start: { date: task.date }, end: { date: addDays(task.date, 1) } };
  return {
    summary: `${task.done_at ? "✓ " : ""}${task.title}`,
    description: "Added from Phi Dara",
    ...when,
    extendedProperties: { private: { phiTaskId: task.id } },
  };
}
