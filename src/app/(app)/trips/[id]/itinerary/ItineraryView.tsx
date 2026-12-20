"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { BedIcon, PlaneIcon, TrainIcon } from "@/components/icons";
import { Modal } from "@/components/top/Modal";
import { StopForm } from "@/components/trips/StopForm";
import { useTrip } from "@/components/trips/TripProvider";
import { Photo, card, field, ghostBtn, money, primaryBtn } from "@/components/trips/parts";
import { formatDate, type DateKey } from "@/lib/dates";
import { daysBetween, mapsRoute, stopsOn, tripDates, type TripBooking, type TripStop } from "@/lib/trips";
import { useToday } from "@/lib/useToday";

export function ItineraryView() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const today = useToday();
  const trip = api.trip!;
  const dates = tripDates(trip);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const [editing, setEditing] = useState<TripStop | null>(null);
  const day = picked && dates.includes(picked) ? picked : today && dates.includes(today) ? today : dates[0];

  if (!dates.length) {
    return (
      <section className={`${card} p-8`}>
        <h2 className="text-lg font-semibold">{t("noDaysTitle")}</h2>
        <p className="mt-1 max-w-lg text-sm text-muted">{t("noDaysBody")}</p>
      </section>
    );
  }

  const isNew = editing && !api.stops.rows.some((s) => s.id === editing.id);
  const newStop = (date: DateKey): TripStop => ({
    id: crypto.randomUUID(),
    trip_id: api.id,
    date,
    time: null,
    title: "",
    note: null,
    cost: null,
    booked: false,
    photo_path: null,
    transport: null,
    sort_order: Date.now(),
  });

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_300px]">
      <nav aria-label={t("days")} className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {dates.map((d, i) => {
          const on = d === day;
          const title = api.days.find((x) => x.date === d)?.title;
          const count = api.stops.rows.filter((s) => s.date === d).length;
          return (
            <button
              key={d}
              type="button"
              aria-current={on ? "date" : undefined}
              onClick={() => setPicked(d)}
              className={`flex min-w-36 shrink-0 flex-col gap-0.5 rounded-xl border px-3 py-2.5 text-left ${
                on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-sage"
              }`}
            >
              <span className={`text-xs ${on ? "text-paper/75" : "text-muted"}`}>
                {t("dayN", { n: i + 1 })} · {formatDate(d, { weekday: "short", month: "short", day: "numeric" })}
              </span>
              <span className="truncate text-sm font-semibold">{title || (count ? t("stopsCount", { count }) : t("openDay"))}</span>
            </button>
          );
        })}
      </nav>

      <DayPlan
        key={day}
        day={day}
        index={dates.indexOf(day)}
        onAdd={() => setEditing(newStop(day))}
        onOpen={setEditing}
      />

      <DaySide key={`side-${day}`} day={day} />

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} label={t("stop")}>
        {editing && (
          <>
            <h2 className="mb-4 text-lg font-semibold">{isNew ? t("addStop") : t("editStop")}</h2>
            <StopForm
              key={editing.id}
              initial={editing}
              dates={dates}
              photoUrl={editing.photo_path ? api.photos.get(editing.photo_path) : undefined}
              onSave={async (s, photo, clear) => {
                setEditing(null);
                let photo_path = s.photo_path;
                if (photo) {
                  const path = await api.uploadPhoto(photo);
                  if (path) {
                    api.removePhoto(s.photo_path);
                    photo_path = path;
                  }
                } else if (clear) {
                  api.removePhoto(s.photo_path);
                  photo_path = null;
                }
                api.stops.save({ ...s, photo_path });
                if (s.date !== day) setPicked(s.date);
              }}
              onDelete={
                isNew
                  ? undefined
                  : () => {
                      api.removePhoto(editing.photo_path);
                      api.stops.remove(editing.id);
                      setEditing(null);
                    }
              }
            />
          </>
        )}
      </Modal>
    </div>
  );
}

function DayPlan({ day, index, onAdd, onOpen }: { day: DateKey; index: number; onAdd: () => void; onOpen: (s: TripStop) => void }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const stops = stopsOn(api.stops.rows, day);
  const saved = api.days.find((d) => d.date === day)?.title ?? "";
  const [title, setTitle] = useState(saved);

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-lg font-semibold">{t("dayN", { n: index + 1 })} ·</span>
        {api.canEdit ? (
          <input
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() !== saved && api.saveDay(day, { title: title.trim() || null })}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            placeholder={t("dayTitlePlaceholder")}
            aria-label={t("dayTitle")}
            className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-lg font-semibold outline-none placeholder:font-normal placeholder:text-muted hover:border-line focus:border-sage sm:max-w-sm"
          />
        ) : (
          <span className="text-lg font-semibold">{saved}</span>
        )}
        <span className="text-sm text-muted">{formatDate(day, { weekday: "long", month: "short", day: "numeric" })}</span>
        {api.canEdit && (
          <button type="button" onClick={onAdd} className={`${primaryBtn} ml-auto h-9`}>
            + {t("addStop")}
          </button>
        )}
      </div>

      <DayBookings day={day} />

      {stops.length === 0 ? (
        <div className={`${card} border-dashed p-6 text-sm text-muted`}>{t("noStops")}</div>
      ) : (
        <ol className="flex flex-col">
          {stops.map((s, i) => (
            <li key={s.id} className="flex flex-col">
              <StopCard stop={s} onOpen={() => onOpen(s)} />
              {i < stops.length - 1 && <Move text={s.transport} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function StopCard({ stop, onOpen }: { stop: TripStop; onOpen: () => void }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const url = stop.photo_path ? api.photos.get(stop.photo_path) : undefined;
  return (
    <div className="flex gap-3">
      <div className="w-12 shrink-0 pt-3.5 text-right text-sm font-semibold">{stop.time ?? ""}</div>
      <div className="flex w-3 shrink-0 flex-col items-center">
        <span className="mt-[18px] h-3 w-3 rounded-full bg-sage" />
        <span className="w-0.5 flex-1 bg-line" />
      </div>
      <button
        type="button"
        onClick={onOpen}
        disabled={!api.canEdit}
        className={`${card} flex min-w-0 flex-1 items-start gap-3 p-3 text-left hover:border-sage disabled:cursor-default disabled:hover:border-line`}
      >
        {url && <Photo url={url} className="h-[72px] w-24 shrink-0 rounded-lg" />}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{stop.title}</span>
            {stop.booked && <span className="rounded-full bg-sage-tint px-2 py-0.5 text-[11px] font-medium text-sage">{t("booked")}</span>}
            {stop.cost !== null && <span className="ml-auto text-sm font-semibold">{stop.cost === 0 ? t("free") : money(stop.cost)}</span>}
          </span>
          {stop.note && <span className="whitespace-pre-line text-[13px] leading-relaxed text-muted">{stop.note}</span>}
        </span>
      </button>
    </div>
  );
}

function Move({ text }: { text: string | null }) {
  return (
    <div className="flex gap-3">
      <div className="w-12 shrink-0" />
      <div className="flex w-3 shrink-0 justify-center">
        <span className="w-0.5 bg-line" />
      </div>
      <div className="py-1.5">
        {text ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-tint/70 px-2.5 py-1 text-xs text-ink-soft">
            <TrainIcon size={13} />
            {text}
          </span>
        ) : (
          <span className="block h-3" />
        )}
      </div>
    </div>
  );
}

/** Flights and check-ins that fall on this day, from the bookings. */
function DayBookings({ day }: { day: DateKey }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const items: { b: TripBooking; what: "flight" | "checkIn" | "checkOut" | "transport" | "arrive" }[] = [];
  for (const b of api.bookings.rows) {
    if (b.kind === "flight" && b.start_date === day) items.push({ b, what: "flight" });
    if (b.kind === "transport" && b.start_date === day) items.push({ b, what: "transport" });
    // Overnight flight or train: also show when it lands on the later day.
    if ((b.kind === "flight" || b.kind === "transport") && b.end_date && b.start_date && b.end_date !== b.start_date && b.end_date === day) {
      items.push({ b, what: "arrive" });
    }
    if (b.kind === "stay" && b.start_date === day) items.push({ b, what: "checkIn" });
    if (b.kind === "stay" && b.end_date === day) items.push({ b, what: "checkOut" });
  }
  if (!items.length) return null;
  const timeOf = (x: (typeof items)[number]) => (x.what === "checkOut" || x.what === "arrive" ? x.b.end_time : x.b.start_time) ?? "99";
  items.sort((x, y) => timeOf(x).localeCompare(timeOf(y)));
  return (
    <div className="mb-1 flex flex-wrap gap-2">
      {items.map(({ b, what }) => {
        const Icon = what === "flight" || what === "arrive" ? (b.kind === "transport" ? TrainIcon : PlaneIcon) : what === "transport" ? TrainIcon : BedIcon;
        const time = what === "checkOut" || what === "arrive" ? b.end_time : b.start_time;
        // Departure → arrival, with +1 when it lands the next day.
        const travel = what === "flight" || what === "transport";
        const later = b.start_date && b.end_date ? daysBetween(b.start_date, b.end_date) : 0;
        return (
          <span key={b.id + what} className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-[13px]">
            <Icon size={14} />
            {time && (
              <b className="font-semibold">
                {time}
                {travel && b.end_time && (
                  <>
                    {" → "}
                    {b.end_time}
                    {later > 0 && <sup className="ml-0.5 text-[10px] font-semibold text-muted">+{later}</sup>}
                  </>
                )}
              </b>
            )}
            {what === "checkIn"
              ? t("checkInAt", { name: b.title })
              : what === "checkOut"
                ? t("checkOutOf", { name: b.title })
                : what === "arrive"
                  ? t("arriveAt", { name: b.title })
                  : b.title}
          </span>
        );
      })}
    </div>
  );
}

function DaySide({ day }: { day: DateKey }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const stops = stopsOn(api.stops.rows, day);
  const spend = stops.reduce((sum, s) => sum + (s.cost ?? 0), 0);
  const route = mapsRoute(stops, api.trip!.places.at(-1) ?? null);
  const saved = api.days.find((d) => d.date === day)?.note ?? "";
  const [note, setNote] = useState(saved);

  return (
    <aside className="flex flex-col gap-4 lg:col-span-2 xl:col-span-1">
      <section className={`${card} flex flex-col gap-1.5 p-5`}>
        <h2 className="mb-1 font-semibold">{t("atAGlance")}</h2>
        <div className="flex justify-between text-sm">
          <span className="text-muted">{t("stopsLabel")}</span>
          <b className="font-semibold">{stops.length}</b>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">{t("plannedSpend")}</span>
          <b className="font-semibold">{spend ? money(spend) : "—"}</b>
        </div>
        {route && (
          <a href={route} target="_blank" rel="noreferrer" className={`${ghostBtn} mt-2 justify-center`}>
            {t("openRoute")}
          </a>
        )}
      </section>
      <section className={`${card} flex flex-col gap-2 p-5`}>
        <h2 className="font-semibold">{t("dayNotes")}</h2>
        {api.canEdit ? (
          <textarea
            value={note}
            maxLength={2000}
            rows={5}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note.trim() !== saved && api.saveDay(day, { note: note.trim() || null })}
            placeholder={t("dayNotesPlaceholder")}
            aria-label={t("dayNotes")}
            className={`${field} resize-y`}
          />
        ) : (
          <p className="whitespace-pre-line text-sm text-muted">{saved || "—"}</p>
        )}
      </section>
    </aside>
  );
}
