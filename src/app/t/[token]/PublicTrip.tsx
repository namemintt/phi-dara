"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { BedIcon, PinIcon, PlaneIcon, TrainIcon } from "@/components/icons";
import { LengthLabel, card, dateRange } from "@/components/trips/parts";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { stopsOn, tripDates, type TripStop } from "@/lib/trips";

type PublicPlan = {
  name: string;
  places: string[];
  start_date: string | null;
  end_date: string | null;
  days: { date: string; title: string | null }[];
  stops: Pick<TripStop, "date" | "time" | "title" | "note" | "transport">[];
  bookings: { kind: string; title: string; details: string | null; start_date: string | null; end_date: string | null; start_time: string | null }[];
};

/** What family at home sees from a trip's view link: the plan, no money, no people. */
export function PublicTrip() {
  const t = useTranslations("Trips");
  const { token } = useParams<{ token: string }>();
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const valid = /^[0-9a-f-]{36}$/.test(token);
  const [loaded, setPlan] = useState<PublicPlan | null | "missing">(null);
  const plan = valid ? loaded : "missing";

  useEffect(() => {
    if (!supabase || !valid) return;
    supabase.rpc("trip_public", { token }).then(({ data }) => setPlan((data as PublicPlan | null) ?? "missing"));
  }, [supabase, token, valid]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8">
      <header className="flex items-center gap-3">
        <Logo />
        <span className="ml-auto text-xs text-muted">{t("viewOnly")}</span>
      </header>
      {plan === null ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : plan === "missing" ? (
        <p className="text-muted">{t("linkOff")}</p>
      ) : (
        <Plan plan={plan} />
      )}
    </div>
  );
}

function Plan({ plan }: { plan: PublicPlan }) {
  const t = useTranslations("Trips");
  const dates = tripDates(plan);
  const stops = plan.stops.map((s, i) => ({ ...s, id: String(i), trip_id: "", cost: null, booked: false, photo_path: null, sort_order: i }));
  const flights = plan.bookings.filter((b) => b.kind !== "stay");
  const stays = plan.bookings.filter((b) => b.kind === "stay");
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-bold tracking-tight">{plan.name}</h1>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {plan.places.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <PinIcon size={15} />
              {plan.places.join(" · ")}
            </span>
          )}
          {plan.start_date && plan.end_date && (
            <span>
              {dateRange(plan.start_date, plan.end_date)} ·{" "}
              <b className="font-semibold text-ink">
                <LengthLabel start={plan.start_date} end={plan.end_date} />
              </b>
            </span>
          )}
        </div>
      </div>

      {(flights.length > 0 || stays.length > 0) && (
        <section className={`${card} flex flex-col gap-2 p-5`}>
          {[...flights, ...stays].map((b, i) => {
            const Icon = b.kind === "flight" ? PlaneIcon : b.kind === "stay" ? BedIcon : TrainIcon;
            return (
              <div key={i} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 text-sage">
                  <Icon size={16} />
                </span>
                <span className="flex flex-col">
                  <span className="font-medium">{b.title}</span>
                  <span className="text-xs text-muted">
                    {[
                      b.start_date && formatDate(b.start_date, { weekday: "short", month: "short", day: "numeric" }) + (b.start_time ? ` ${b.start_time}` : ""),
                      b.kind === "stay" && b.end_date && `→ ${formatDate(b.end_date, { month: "short", day: "numeric" })}`,
                      b.details,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </div>
            );
          })}
        </section>
      )}

      {dates.map((d, i) => {
        const list = stopsOn(stops, d);
        const title = plan.days.find((x) => x.date === d)?.title;
        return (
          <section key={d} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">
              {t("dayN", { n: i + 1 })} · {formatDate(d, { weekday: "short", month: "short", day: "numeric" })}
              {title && <span className="text-muted"> · {title}</span>}
            </h2>
            {list.length === 0 ? (
              <p className="text-sm text-muted">{t("openDay")}</p>
            ) : (
              <ol className={`${card} flex flex-col p-2`}>
                {list.map((s) => (
                  <li key={s.id} className="flex gap-3 border-b border-line px-3 py-2.5 last:border-0">
                    {s.time && <span className="w-12 shrink-0 text-sm font-semibold">{s.time}</span>}
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium">{s.title}</span>
                      {s.note && <span className="whitespace-pre-line text-[13px] text-muted">{s.note}</span>}
                      {s.transport && <span className="text-xs text-sage">→ {s.transport}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}
      <p className="pb-6 text-center text-xs text-muted">{t("madeWith")}</p>
    </>
  );
}
