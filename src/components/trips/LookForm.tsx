"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate, type DateKey } from "@/lib/dates";
import { cleanItem, type TripLook } from "@/lib/tripLooks";
import { cleanUrl } from "@/lib/trips";
import { PhotoPicker, field, ghostBtn, primaryBtn } from "./parts";

export type LookPhotos = { photo: File | null; inspo: File | null; clearPhoto: boolean; clearInspo: boolean };

/** One look: when or where, the outfit, an idea photo or link, the pieces, a tip. */
export function LookForm({
  initial,
  dates,
  places,
  photoUrl,
  inspoUrl,
  onSave,
  onDelete,
}: {
  initial: TripLook;
  dates: DateKey[];
  places: string[];
  photoUrl?: string;
  inspoUrl?: string;
  onSave: (l: TripLook, photos: LookPhotos) => Promise<boolean>;
  onDelete?: () => void;
}) {
  const t = useTranslations("Trips.looks");
  const tt = useTranslations("Trips");
  const [l, setL] = useState(initial);
  const [item, setItem] = useState("");
  const [link, setLink] = useState(initial.inspo_url ?? "");
  const [photos, setPhotos] = useState<LookPhotos>({ photo: null, inspo: null, clearPhoto: false, clearInspo: false });
  const [preview, setPreview] = useState({ photo: photoUrl, inspo: inspoUrl });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<TripLook>) => setL((x) => ({ ...x, ...p }));
  const label = "text-xs font-semibold uppercase tracking-wide text-muted";
  const badLink = Boolean(link.trim()) && !cleanUrl(link);

  const addItem = (raw: string) => {
    const parts = raw.split(",").map(cleanItem).filter(Boolean);
    if (!parts.length) return;
    setL((x) => ({ ...x, items: [...x.items, ...parts.filter((p) => !x.items.some((i) => i.toLowerCase() === p.toLowerCase()))].slice(0, 30) }));
    setItem("");
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!l.title.trim() || badLink || busy) return;
        setBusy(true);
        const items = item.trim() ? [...l.items, ...item.split(",").map(cleanItem).filter(Boolean)] : l.items;
        await onSave(
          {
            ...l,
            title: l.title.trim().slice(0, 80),
            place: l.place?.trim().slice(0, 80) || null,
            tip: l.tip?.trim().slice(0, 300) || null,
            inspo_url: cleanUrl(link),
            items: items.slice(0, 30),
          },
          photos,
        );
        setBusy(false);
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={label}>{tt("day")}</span>
          <select value={l.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} className={field}>
            <option value="">{t("anyDay")}</option>
            {dates.map((d, i) => (
              <option key={d} value={d}>
                {tt("dayN", { n: i + 1 })} · {formatDate(d, { weekday: "short", month: "short", day: "numeric" })}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>{t("place")}</span>
          <input list="look-places" value={l.place ?? ""} maxLength={80} onChange={(e) => set({ place: e.target.value })} placeholder={t("placePlaceholder")} className={field} />
          <datalist id="look-places">
            {places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("name")}</span>
        <input autoFocus value={l.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} placeholder={t("namePlaceholder")} className={`${field} text-[15px]`} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className={label}>{t("outfitPhoto")}</span>
          <PhotoPicker
            url={preview.photo}
            label={t("addOutfit")}
            onPick={(f) => {
              setPhotos((p) => ({ ...p, photo: f, clearPhoto: false }));
              setPreview((p) => ({ ...p, photo: URL.createObjectURL(f) }));
            }}
            onClear={() => {
              setPhotos((p) => ({ ...p, photo: null, clearPhoto: true }));
              setPreview((p) => ({ ...p, photo: undefined }));
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className={label}>{t("inspo")}</span>
          <PhotoPicker
            url={preview.inspo}
            label={t("addInspo")}
            onPick={(f) => {
              setPhotos((p) => ({ ...p, inspo: f, clearInspo: false }));
              setPreview((p) => ({ ...p, inspo: URL.createObjectURL(f) }));
            }}
            onClear={() => {
              setPhotos((p) => ({ ...p, inspo: null, clearInspo: true }));
              setPreview((p) => ({ ...p, inspo: undefined }));
            }}
          />
        </div>
      </div>
      <label className="flex flex-col gap-1">
        <span className={label}>{t("inspoLink")}</span>
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://pinterest.com/…" className={field} />
        {badLink && <span className="text-xs text-clay">{tt("badLink")}</span>}
      </label>

      <div className="flex flex-col gap-1.5">
        <span className={label}>{t("pieces")}</span>
        {l.items.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {l.items.map((i) => (
              <span key={i} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper py-0.5 pl-2.5 pr-1 text-sm">
                {i}
                <button type="button" aria-label={t("removePiece", { name: i })} onClick={() => set({ items: l.items.filter((x) => x !== i) })} className="h-5 w-5 rounded-full text-muted hover:text-clay">
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <input
          value={item}
          onChange={(e) => setItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addItem(item);
            }
          }}
          onBlur={() => addItem(item)}
          aria-label={t("pieces")}
          placeholder={t("piecesPlaceholder")}
          className={field}
        />
      </div>

      <label className="flex flex-col gap-1">
        <span className={label}>{t("tip")}</span>
        <textarea value={l.tip ?? ""} maxLength={300} rows={2} onChange={(e) => set({ tip: e.target.value })} placeholder={t("tipPlaceholder")} className={`${field} resize-y`} />
      </label>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={l.shared} onChange={(e) => set({ shared: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[var(--sage)]" />
        <span>
          {t("shareLook")}
          <span className="block text-xs text-muted">{t("shareLookHint")}</span>
        </span>
      </label>

      <div className="flex items-center gap-3">
        {onDelete &&
          (confirm ? (
            <span className="flex items-center gap-2 text-sm">
              {tt("confirmDeleteItem")}
              <button type="button" onClick={onDelete} className="font-semibold text-clay">
                {tt("delete")}
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="text-muted">
                {tt("cancel")}
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className={`${ghostBtn} text-clay`}>
              {tt("delete")}
            </button>
          ))}
        <button type="submit" disabled={!l.title.trim() || badLink || busy} className={`${primaryBtn} ml-auto`}>
          {busy ? tt("saving") : tt("save")}
        </button>
      </div>
    </form>
  );
}
