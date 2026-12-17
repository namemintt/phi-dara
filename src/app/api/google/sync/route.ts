import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CONNECTION_COLUMNS, accessTokenFor, type Connection } from "@/lib/google/server";
import { eventForTask } from "@/lib/google/push";
import type { DateKey } from "@/lib/dates";

const API = "https://www.googleapis.com/calendar/v3";

type Body = { taskId?: string; timeZone?: string; remove?: boolean };

/**
 * Brings one task's copy in Google in line with the task: creates, updates or
 * deletes the event in the "Phi Dara" calendar. remove: the task is about to
 * be deleted, so delete its event.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as Body;
  if (!body.taskId) return NextResponse.json({ error: "taskId" }, { status: 400 });
  const timeZone = isZone(body.timeZone) ? body.timeZone : "UTC";

  const supabase = await createClient();
  const [{ data: conn }, { data: task }] = await Promise.all([
    supabase.from("google_connections").select(CONNECTION_COLUMNS).maybeSingle<Connection>(),
    supabase
      .from("tasks")
      .select("id, title, date, time, done_at, google_sync, google_event_id")
      .eq("id", body.taskId)
      .maybeSingle(),
  ]);
  if (!task) return NextResponse.json({ ok: true }); // already gone
  if (!conn?.can_write) return NextResponse.json({ error: "nowrite" }, { status: 409 });

  const token = await accessTokenFor(supabase, conn);
  if (token === "revoked") return NextResponse.json({ error: "reconnect" }, { status: 409 });
  if (!token) return NextResponse.json({ error: "google" }, { status: 502 });
  const call = (path: string, init?: RequestInit) =>
    fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      cache: "no-store",
    });

  const wanted = !body.remove && task.google_sync && task.date;
  const calendarId = conn.write_calendar_id;
  const eventPath = (cal: string, id: string) => `/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}`;

  // Not wanted in Google (any more): delete the copy if there is one.
  if (!wanted) {
    if (task.google_event_id && calendarId) {
      const res = await call(eventPath(calendarId, task.google_event_id), { method: "DELETE" });
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        return NextResponse.json({ error: "google" }, { status: 502 });
      }
    }
    if (task.google_event_id && !body.remove) {
      await supabase.from("tasks").update({ google_event_id: null }).eq("id", task.id);
    }
    return NextResponse.json({ ok: true });
  }

  const cal = calendarId ?? (await createCalendar(call, timeZone));
  if (!cal) return NextResponse.json({ error: "google" }, { status: 502 });
  if (!calendarId) {
    await supabase.from("google_connections").update({ write_calendar_id: cal }).eq("user_id", conn.user_id);
  }

  const event = eventForTask({ ...task, date: task.date as DateKey }, timeZone);
  if (task.google_event_id) {
    const res = await call(eventPath(cal, task.google_event_id), { method: "PUT", body: JSON.stringify(event) });
    if (res.ok) return NextResponse.json({ ok: true });
    if (res.status !== 404 && res.status !== 410) return NextResponse.json({ error: "google" }, { status: 502 });
    // The event was deleted in Google: make it again below.
  }
  let res = await call(`/calendars/${encodeURIComponent(cal)}/events`, { method: "POST", body: JSON.stringify(event) });
  if (res.status === 404 && calendarId) {
    // The person deleted the "Phi Dara" calendar: make a new one.
    const fresh = await createCalendar(call, timeZone);
    if (!fresh) return NextResponse.json({ error: "google" }, { status: 502 });
    await supabase.from("google_connections").update({ write_calendar_id: fresh }).eq("user_id", conn.user_id);
    res = await call(`/calendars/${encodeURIComponent(fresh)}/events`, { method: "POST", body: JSON.stringify(event) });
  }
  if (!res.ok) return NextResponse.json({ error: "google" }, { status: 502 });
  const created = (await res.json()) as { id: string };
  await supabase.from("tasks").update({ google_event_id: created.id }).eq("id", task.id);
  return NextResponse.json({ ok: true });
}

async function createCalendar(call: (path: string, init?: RequestInit) => Promise<Response>, timeZone: string) {
  const res = await call("/calendars", {
    method: "POST",
    body: JSON.stringify({ summary: "Phi Dara", description: "Tasks you chose to add from Phi Dara", timeZone }),
  });
  if (!res.ok) return null;
  return ((await res.json()) as { id: string }).id;
}

function isZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
