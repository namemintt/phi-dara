import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CONNECTION_COLUMNS, accessTokenFor, googleConfigured, type Connection } from "@/lib/google/server";
import type { GoogleEvent } from "@/lib/google/events";

const MAX_CALENDARS = 10;
const isIso = (s: string | null) => Boolean(s && !Number.isNaN(Date.parse(s)));

type ApiEvent = {
  id: string;
  status?: string;
  summary?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

// Events from the calendars the person shows in Google, between timeMin and timeMax.
export async function GET(request: NextRequest) {
  const timeMin = request.nextUrl.searchParams.get("timeMin");
  const timeMax = request.nextUrl.searchParams.get("timeMax");
  if (!isIso(timeMin) || !isIso(timeMax)) return NextResponse.json({ error: "bad range" }, { status: 400 });

  const supabase = await createClient();
  const { data: conn } = await supabase
    .from("google_connections")
    .select(CONNECTION_COLUMNS)
    .maybeSingle<Connection>();
  if (!googleConfigured || !conn) return NextResponse.json({ connected: false, events: [] });

  const token = await accessTokenFor(supabase, conn);
  if (token === "revoked") return NextResponse.json({ connected: true, reconnect: true, events: [] });
  if (!token) return NextResponse.json({ connected: true, error: "google", events: [] });

  const get = (url: string) => fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  const listRes = await get("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader");
  if (listRes.status === 401 || listRes.status === 403) {
    return NextResponse.json({ connected: true, reconnect: true, events: [] });
  }
  const list = listRes.ok ? ((await listRes.json()).items as { id: string; summary?: string; selected?: boolean }[]) : [];
  // Skip the "Phi Dara" calendar: those are our own tasks, already on screen.
  const calendars = list.filter((c) => c.selected && c.id !== conn.write_calendar_id).slice(0, MAX_CALENDARS);
  if (!calendars.length) calendars.push({ id: "primary", summary: "Calendar" });

  const params = new URLSearchParams({
    timeMin: timeMin!,
    timeMax: timeMax!,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "250",
  });
  const results = await Promise.all(
    calendars.map(async (cal) => {
      const res = await get(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?${params}`);
      if (!res.ok) return [];
      const items = ((await res.json()).items ?? []) as ApiEvent[];
      return items
        .filter((e) => e.status !== "cancelled" && (e.start?.date || e.start?.dateTime))
        .map<GoogleEvent>((e) => ({
          id: `${cal.id}:${e.id}`,
          title: e.summary?.trim() || "(No title)",
          start: (e.start!.date ?? e.start!.dateTime)!,
          end: (e.end?.date ?? e.end?.dateTime ?? e.start!.date ?? e.start!.dateTime)!,
          allDay: Boolean(e.start!.date),
          link: e.htmlLink ?? null,
          calendar: cal.summary ?? "",
        }));
    }),
  );
  return NextResponse.json({ connected: true, email: conn.google_email, events: results.flat() });
}
