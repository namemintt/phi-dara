"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate, type DateKey } from "@/lib/dates";
import { parseCost, type TripStop } from "@/lib/trips";
import { PhotoPicker, field, primaryBtn } from "./parts";

/** One place on the plan: when, what, notes, cost, getting on, a photo. */
export function StopForm({
  initial,
  dates,
  photoUrl,
  onSave,
  onDelete,
}: {
  initial: TripStop;
  dates: DateKey[];
  photoUrl?: string;
  onSave: (s: TripStop, photo: File | null, clearPhoto: boolean) => void;
  onDelete?: () => void;
}) {
  const t = useTranslations("Trips");
  const [s, setS] = useState(initial);
  const [cost, setCost] = useState(initial.cost === null ? "" : String(initial.cost));
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | undefined>(photoUrl);
  const [cleared, setCleared] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<TripStop>) => setS((x) => ({ ...x, ...p }));
  const amount = cost.trim() ? parseCost(cost) : null;
  const badCost = Boolean(cost.trim()) && (amount === null || amount < 0);
  const label = "text-xs font-semibold uppercase tracking-wide text-muted";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!s.title.trim() || badCost) return;
        onSave(
          {
            ...s,
            title: s.title.trim().slice(0, 120),
            note: s.note?.trim().slice(0, 1000) || null,
            transport: s.transport?.trim().slice(0, 120) || null,
            cost: amount,
          },
          photo,
          cleared,
        );
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="flex flex-col gap-1">
          <span className={label}>{t("day")}</span>
          <select value={s.date} onChange={(e) => set({ date: e.target.value })} className={field}>
            {dates.map((d, i) => (
              <option key={d} value={d}>
                {t("dayN", { n: i + 1 })} · {formatDate(d, { weekday: "short", month: "short", day: "numeric" })}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>{t("time")}</span>
          <input type="time" value={s.time ?? ""} onChange={(e) => set({ time: e.target.value || null })} className={`${field} w-[7.5rem]`} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("place")}</span>
        <input autoFocus value={s.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder={t("placePlaceholder")} className={`${field} text-[15px]`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("notes")}</span>
        <textarea value={s.note ?? ""} maxLength={1000} rows={3} onChange={(e) => set({ note: e.target.value })} placeholder={t("notesPlaceholder")} className={`${field} resize-y`} />
      </label>
      <div className="grid grid-cols-[8rem_1fr] items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className={label}>{t("cost")}</span>
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="฿" className={field} />
        </label>
        <label className="inline-flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={s.booked} onChange={(e) => set({ booked: e.target.checked })} className="h-4 w-4 accent-[var(--sage)]" />
          {t("bookedTicket")}
        </label>
      </div>
      {badCost && <p className="-mt-2 text-xs text-clay">{t("badPrice")}</p>}
      <label className="flex flex-col gap-1">
        <span className={label}>{t("gettingToNext")}</span>
        <input value={s.transport ?? ""} maxLength={120} onChange={(e) => set({ transport: e.target.value })} placeholder={t("transportPlaceholder")} className={field} />
      </label>
      <div className="flex flex-col gap-1">
        <span className={label}>{t("photo")}</span>
        <PhotoPicker
          url={preview}
          label={t("addPhoto")}
          onPick={(f) => {
            setPhoto(f);
            setCleared(false);
            setPreview(URL.createObjectURL(f));
          }}
          onClear={() => {
            setPhoto(null);
            setCleared(true);
            setPreview(undefined);
          }}
        />
      </div>
      <div className="flex items-center gap-2 pt-1">
        {onDelete && (
          <button type="button" onClick={() => (confirm ? onDelete() : setConfirm(true))} className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10">
            {confirm ? t("confirmDeleteItem") : t("delete")}
          </button>
        )}
        <button type="submit" disabled={!s.title.trim() || badCost} className={`${primaryBtn} ml-auto`}>
          {t("save")}
        </button>
      </div>
    </form>
  );
}
