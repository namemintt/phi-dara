"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, fromKey, type DateKey } from "@/lib/dates";
import { eventsByDay, type DayEvent, type GoogleEvent } from "@/lib/google/events";

type Result = { connected: boolean; reconnect?: boolean; error?: string; events: GoogleEvent[] };

// Remembers recent ranges so going back and forth doesn't flicker.
const cache = new Map<string, Result>();

/** Google Calendar events between two days (inclusive), grouped by local day. */
export function useGoogleEvents(from: DateKey | null, to: DateKey | null) {
  const key = from && to ? `${from}|${to}` : null;
  const [result, setResult] = useState<{ key: string; data: Result } | null>(null);

  useEffect(() => {
    if (!key || !from || !to) return;
    let cancelled = false;
    const params = new URLSearchParams({
      timeMin: fromKey(from).toISOString(),
      timeMax: fromKey(addDays(to, 1)).toISOString(),
    });
    fetch(`/api/google/events?${params}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Result>) : null))
      .then((data) => {
        if (cancelled || !data) return;
        cache.set(key, data);
        setResult({ key, data });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key, from, to]);

  const data = (result?.key === key ? result.data : null) ?? (key ? cache.get(key) : undefined) ?? null;
  const byDay = useMemo(() => eventsByDay(data?.events ?? []), [data]);
  return {
    /** null until the first answer */
    connected: data ? data.connected : null,
    reconnect: Boolean(data?.reconnect),
    byDay,
    on: (date: DateKey): DayEvent[] => byDay.get(date) ?? [],
  };
}

export type GoogleApi = ReturnType<typeof useGoogleEvents>;
