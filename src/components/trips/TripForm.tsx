"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { tripLength, type Trip } from "@/lib/trips";
import { PhotoPicker, PlacesInput, field, primaryBtn } from "./parts";

export type TripInput = Pick<Trip, "name" | "places" | "start_date" | "end_date">;

/** Name, where, when and a cover. Creates a trip or edits one. */
export function TripForm({
  initial,
  coverUrl,
  submitLabel,
  onSubmit,
  busy,
}: {
  initial?: TripInput;
  coverUrl?: string;
  submitLabel: string;
  onSubmit: (v: TripInput, cover: File | null) => void;
  busy?: boolean;
}) {
  const t = useTranslations("Trips");
  const [name, setName] = useState(initial?.name ?? "");
  const [places, setPlaces] = useState<string[]>(initial?.places ?? []);
  const [start, setStart] = useState(initial?.start_date ?? "");
  const [end, setEnd] = useState(initial?.end_date ?? "");
  const [cover, setCover] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | undefined>(coverUrl);
  const len = tripLength(start || null, end || null);
  const badDates = Boolean((start && !end) || (!start && end) || (start && end && end < start));
  const tooLong = Boolean(len && len.days > 61);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || badDates || tooLong) return;
        onSubmit({ name: name.trim().slice(0, 80), places, start_date: start || null, end_date: end || null }, cover);
      }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("tripName")}</span>
        <input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t("tripNamePlaceholder")} className={`${field} text-[15px]`} />
      </label>
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("where")}</span>
        <PlacesInput value={places} onChange={setPlaces} />
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("dates")}</span>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label={t("startDate")}
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (!end || end < e.target.value) setEnd(e.target.value);
            }}
            className={`${field} min-w-0 flex-1`}
          />
          <span className="text-muted">{t("to")}</span>
          <input type="date" aria-label={t("endDate")} value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className={`${field} min-w-0 flex-1`} />
        </div>
        <div className="mt-1 flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-[13px]">
          <span className="text-muted">{t("lengthAuto")}</span>
          <b className="font-semibold">{len ? t("length", { days: len.days, nights: len.nights }) : t("noDatesYet")}</b>
        </div>
        {badDates && <p className="text-xs text-clay">{t("datesBoth")}</p>}
        {tooLong && <p className="text-xs text-clay">{t("tooLong")}</p>}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("cover")}</span>
        <PhotoPicker
          url={preview}
          label={t("addCover")}
          onPick={(f) => {
            setCover(f);
            setPreview(URL.createObjectURL(f));
          }}
        />
      </div>
      <button type="submit" disabled={!name.trim() || badDates || tooLong || busy} className={`${primaryBtn} mt-1`}>
        {busy ? t("saving") : submitLabel}
      </button>
    </form>
  );
}
