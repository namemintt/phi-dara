"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import { PinIcon } from "@/components/icons";
import { TripForm } from "@/components/trips/TripForm";
import { Avatars, LengthLabel, Photo, card, dateRange, primaryBtn } from "@/components/trips/parts";
import { useTrips, type TripSummary } from "@/components/trips/useTrips";
import type { DateKey } from "@/lib/dates";
import { daysBetween, sortTrips, tripPhase, type TripPhase } from "@/lib/trips";
import { useToday } from "@/lib/useToday";

type Filter = "upcoming" | "past" | "wishlist";
const inFilter = (p: TripPhase, f: Filter) => (f === "upcoming" ? p === "upcoming" || p === "now" : p === f);

export function TripsView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <TripsScreen today={today} />;
}

function TripsScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Trips");
  const router = useRouter();
  const { trips, loaded, error, clearError, addTrip, covers } = useTrips();
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const sorted = sortTrips(trips, today);
  const list = sorted.filter((x) => inFilter(tripPhase(x, today), filter));
  const featured = filter === "upcoming" ? list[0] : undefined;
  const rest = featured ? list.slice(1) : list;
  const count = (f: Filter) => trips.filter((x) => inFilter(tripPhase(x, today), f)).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <div role="tablist" className="flex rounded-full border border-line bg-card p-0.5">
          {(["upcoming", "past", "wishlist"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === k ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
            >
              {t(`filter.${k}`, { count: count(k) })}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setCreating(true)} className={`${primaryBtn} ml-auto`}>
          + {t("newTrip")}
        </button>
      </div>

      {error && <ErrorNote message={error} onClose={clearError} />}

      {!loaded ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : trips.length === 0 ? (
        <section className={`${card} flex flex-col items-start gap-3 p-8`}>
          <h2 className="text-xl font-semibold">{t("emptyTitle")}</h2>
          <p className="max-w-lg text-sm text-muted">{t("emptyBody")}</p>
          <button type="button" onClick={() => setCreating(true)} className={primaryBtn}>
            + {t("newTrip")}
          </button>
        </section>
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">{t(`none.${filter}`)}</p>
      ) : (
        <>
          {featured && <Featured trip={featured} today={today} cover={featured.cover_path ? covers.get(featured.cover_path) : undefined} />}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {rest.map((trip) => (
                <TripCard key={trip.id} trip={trip} today={today} cover={trip.cover_path ? covers.get(trip.cover_path) : undefined} />
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} label={t("newTrip")}>
        <h2 className="mb-4 text-lg font-semibold">{t("newTrip")}</h2>
        <TripForm
          submitLabel={t("createTrip")}
          busy={busy}
          onSubmit={async (v, cover) => {
            setBusy(true);
            const id = await addTrip(v, cover);
            setBusy(false);
            if (id) {
              setCreating(false);
              router.push(`/trips/${id}`);
            }
          }}
        />
        <p className="mt-3 text-xs text-muted">{t("inviteLater")}</p>
      </Modal>
    </div>
  );
}

function Countdown({ trip, today }: { trip: TripSummary; today: DateKey }) {
  const t = useTranslations("Trips");
  const phase = tripPhase(trip, today);
  if (phase === "now") return <span className="rounded-full bg-amber/25 px-2.5 py-0.5 text-xs font-semibold">{t("happeningNow")}</span>;
  if (phase === "upcoming") {
    const n = daysBetween(today, trip.start_date!);
    return <span className="rounded-full bg-sage-tint px-2.5 py-0.5 text-xs font-medium text-sage">{t("inDays", { count: n })}</span>;
  }
  if (phase === "past") return <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-medium text-muted">{t("pastTrip")}</span>;
  return <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-medium">{t("wishlist")}</span>;
}

function When({ trip }: { trip: TripSummary }) {
  const t = useTranslations("Trips");
  if (!trip.start_date || !trip.end_date) return <span>{t("noDatesYet")}</span>;
  return (
    <span>
      {dateRange(trip.start_date, trip.end_date)} ·{" "}
      <b className="font-semibold text-ink">
        <LengthLabel start={trip.start_date} end={trip.end_date} />
      </b>
    </span>
  );
}

function Featured({ trip, today, cover }: { trip: TripSummary; today: DateKey; cover?: string }) {
  const t = useTranslations("Trips");
  const booked = trip.bookings.filter((b) => b.status === "booked").length;
  const done = trip.todos.filter((x) => x.done).length;
  return (
    <Link href={`/trips/${trip.id}`} className={`${card} flex flex-col gap-5 p-4 hover:border-sage sm:flex-row`}>
      <Photo url={cover} label={trip.places.join(" · ") || trip.name} className="h-48 w-full shrink-0 rounded-xl sm:h-52 sm:w-80" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("nextTrip")}</span>
          <Countdown trip={trip} today={today} />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">{trip.name}</h2>
        <div className="flex flex-col gap-0.5 text-sm text-muted">
          {trip.places.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <PinIcon size={15} />
              {trip.places.join(" · ")}
            </span>
          )}
          <When trip={trip} />
        </div>
        <div className="flex items-center gap-2">
          <Avatars members={trip.members} />
          <span className="truncate text-sm text-muted">{trip.members.map((m) => m.display_name ?? m.email.split("@")[0]).join(", ")}</span>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2 sm:max-w-md">
          <Stat label={t("bookings")} value={trip.bookings.length ? t("bookedOf", { done: booked, total: trip.bookings.length }) : "—"} />
          <Stat label={t("beforeWeGo")} value={trip.todos.length ? t("doneOf", { done, total: trip.todos.length }) : "—"} />
        </div>
      </div>
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function TripCard({ trip, today, cover }: { trip: TripSummary; today: DateKey; cover?: string }) {
  return (
    <Link href={`/trips/${trip.id}`} className={`${card} flex flex-col gap-2.5 p-3 hover:border-sage`}>
      <Photo url={cover} label={trip.places.join(" · ") || trip.name} className="h-28 w-full rounded-xl" />
      <div className="flex items-start justify-between gap-2 px-1">
        <span className="font-semibold leading-snug">{trip.name}</span>
        <Countdown trip={trip} today={today} />
      </div>
      <div className="flex flex-col gap-0.5 px-1 text-[13px] text-muted">
        {trip.places.length > 0 && <span>{trip.places.join(" · ")}</span>}
        <When trip={trip} />
      </div>
      <div className="px-1 pb-1">
        <Avatars members={trip.members} size={24} />
      </div>
    </Link>
  );
}
