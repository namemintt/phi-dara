"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { cleanUrl, parseCost, type BookingKind, type TripBooking } from "@/lib/trips";
import { field, primaryBtn } from "./parts";

const KINDS: BookingKind[] = ["flight", "stay", "transport", "activity", "other"];

export function emptyBooking(tripId: string, kind: BookingKind, date: string | null): TripBooking {
  return {
    id: crypto.randomUUID(),
    trip_id: tripId,
    kind,
    title: "",
    details: null,
    start_date: date,
    end_date: null,
    start_time: null,
    end_time: null,
    price: null,
    per_person: kind === "flight",
    ref: null,
    status: "to_book",
    link: null,
    sort_order: Date.now(),
  };
}

/** A flight, stay or other booking: when, how much, booked yet. */
export function BookingForm({
  initial,
  onSave,
  onDelete,
}: {
  initial: TripBooking;
  onSave: (b: TripBooking) => void;
  onDelete?: () => void;
}) {
  const t = useTranslations("Trips");
  const [b, setB] = useState(initial);
  const [price, setPrice] = useState(initial.price === null ? "" : String(initial.price));
  const [link, setLink] = useState(initial.link ?? "");
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<TripBooking>) => setB((x) => ({ ...x, ...p }));
  const stay = b.kind === "stay";
  const amount = price.trim() ? parseCost(price) : null;
  const badPrice = Boolean(price.trim()) && (amount === null || amount < 0);
  const badLink = Boolean(link.trim()) && !cleanUrl(link);
  const badDates = Boolean(b.start_date && b.end_date && b.end_date < b.start_date);
  const label = "text-xs font-semibold uppercase tracking-wide text-muted";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!b.title.trim() || badPrice || badLink || badDates) return;
        onSave({
          ...b,
          title: b.title.trim().slice(0, 120),
          details: b.details?.trim().slice(0, 300) || null,
          ref: b.ref?.trim().slice(0, 60) || null,
          price: amount,
          link: link.trim() ? cleanUrl(link) : null,
        });
      }}
      className="flex flex-col gap-3.5"
    >
      <div role="radiogroup" aria-label={t("bookingKind")} className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={b.kind === k}
            onClick={() => set({ kind: k })}
            className={`h-8 rounded-full border px-3 text-[13px] ${b.kind === k ? "border-ink bg-ink text-paper" : "border-line bg-card"}`}
          >
            {t(`kind.${k}`)}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("bookingTitle")}</span>
        <input
          autoFocus
          value={b.title}
          maxLength={120}
          onChange={(e) => set({ title: e.target.value })}
          placeholder={t(`titlePlaceholder.${b.kind}`)}
          className={`${field} text-[15px]`}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("details")}</span>
        <input value={b.details ?? ""} maxLength={300} onChange={(e) => set({ details: e.target.value })} placeholder={t(`detailsPlaceholder.${b.kind}`)} className={field} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={label}>{stay ? t("checkIn") : t("from")}</span>
          <div className="flex gap-1.5">
            <input type="date" value={b.start_date ?? ""} onChange={(e) => set({ start_date: e.target.value || null })} className={`${field} min-w-0 flex-1`} />
            <input type="time" aria-label={t("time")} value={b.start_time ?? ""} onChange={(e) => set({ start_time: e.target.value || null })} className={`${field} w-[6.5rem]`} />
          </div>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>{stay ? t("checkOut") : t("until")}</span>
          <div className="flex gap-1.5">
            <input type="date" value={b.end_date ?? ""} min={b.start_date ?? undefined} onChange={(e) => set({ end_date: e.target.value || null })} className={`${field} min-w-0 flex-1`} />
            <input type="time" aria-label={t("time")} value={b.end_time ?? ""} onChange={(e) => set({ end_time: e.target.value || null })} className={`${field} w-[6.5rem]`} />
          </div>
        </label>
      </div>
      {badDates && <p className="-mt-2 text-xs text-clay">{t("endBeforeStart")}</p>}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={label}>{t("price")}</span>
          <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="฿" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>{t("bookingRef")}</span>
          <input value={b.ref ?? ""} maxLength={60} onChange={(e) => set({ ref: e.target.value })} className={field} />
        </label>
      </div>
      {badPrice && <p className="-mt-2 text-xs text-clay">{t("badPrice")}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={b.per_person} onChange={(e) => set({ per_person: e.target.checked })} className="h-4 w-4 accent-[var(--sage)]" />
          {t("perPerson")}
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={b.status === "booked"} onChange={(e) => set({ status: e.target.checked ? "booked" : "to_book" })} className="h-4 w-4 accent-[var(--sage)]" />
          {t("booked")}
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("link")}</span>
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={field} />
      </label>
      {badLink && <p className="-mt-2 text-xs text-clay">{t("badLink")}</p>}
      <div className="flex items-center gap-2 pt-1">
        {onDelete && (
          <button
            type="button"
            onClick={() => (confirm ? onDelete() : setConfirm(true))}
            className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10"
          >
            {confirm ? t("confirmDeleteItem") : t("delete")}
          </button>
        )}
        <button type="submit" disabled={!b.title.trim() || badPrice || badLink || badDates} className={`${primaryBtn} ml-auto`}>
          {t("save")}
        </button>
      </div>
    </form>
  );
}
