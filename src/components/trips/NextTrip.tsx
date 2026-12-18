"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type DateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { daysBetween, tripPhase, type Trip } from "@/lib/trips";

type Next = Pick<Trip, "id" | "name" | "start_date" | "end_date"> & { todos: { done: boolean; title: string }[] };

/** On Today: the next trip within two months, and what is left to do before it. */
export function NextTrip({ today }: { today: DateKey }) {
  const t = useTranslations("Trips");
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [trip, setTrip] = useState<Next | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    supabase
      .from("trips")
      .select("id, name, start_date, end_date, todos:trip_todos(done, title)")
      .gte("end_date", today)
      .order("start_date")
      .limit(1)
      .then(({ data }) => {
        if (!cancelled) setTrip(((data ?? [])[0] as Next | undefined) ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, today]);

  if (!trip || !trip.start_date) return null;
  const phase = tripPhase(trip, today);
  const until = daysBetween(today, trip.start_date);
  if (phase === "upcoming" && until > 60) return null;
  const left = trip.todos.filter((x) => !x.done);

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-5">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-lilac" />
        <h2 className="font-semibold">{phase === "now" ? t("onTrip") : t("nextTrip")}</h2>
        <Link href={`/trips/${trip.id}${phase === "now" ? "/itinerary" : ""}`} className="ml-auto rounded-full border border-line px-3 py-1 text-sm font-medium hover:bg-sage-tint">
          {t("open")}
        </Link>
      </div>
      <p className="text-lg font-semibold leading-snug">
        {trip.name}
        <span className="ml-2 text-sm font-normal text-muted">{phase === "now" ? t("happeningNow") : t("inDays", { count: until })}</span>
      </p>
      {phase === "upcoming" && (
        <p className="text-sm text-muted">
          {left.length ? t("todosLeft", { count: left.length, first: left[0].title }) : trip.todos.length ? t("allSet") : t("noTodos")}
        </p>
      )}
    </section>
  );
}
