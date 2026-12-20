"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate, type DateKey } from "@/lib/dates";
import { formatBaht } from "@/lib/money";
import { initial, memberName, memberTint, tripLength, type TripMember } from "@/lib/trips";

export const card = "rounded-[var(--radius-card)] border border-line bg-card";
export const field = "rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-sage";
export const ghostBtn =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm font-medium hover:border-sage disabled:opacity-50";
export const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-sage px-5 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper";

/** Overlapping initials of the people going. */
export function Avatars({ members, size = 28 }: { members: TripMember[]; size?: number }) {
  return (
    <span className="inline-flex items-center">
      {members.map((m, i) => (
        <span
          key={m.id}
          title={memberName(m)}
          className="inline-flex items-center justify-center rounded-full border-2 border-card font-semibold text-[#1F2A24]"
          style={{ width: size, height: size, marginLeft: i ? -8 : 0, background: memberTint(i), fontSize: size * 0.42 }}
        >
          {initial(m)}
        </span>
      ))}
    </span>
  );
}

export function Avatar({ member, index, size = 28 }: { member: TripMember; index: number; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-[#1F2A24]"
      style={{ width: size, height: size, background: memberTint(index), fontSize: size * 0.42 }}
    >
      {initial(member)}
    </span>
  );
}

/** "Fri Mar 12 – Wed Mar 17, 2027" */
export function dateRange(start: DateKey, end: DateKey) {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const a = formatDate(start, { weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
  const b = formatDate(end, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  return `${a} – ${b}`;
}

export function LengthLabel({ start, end }: { start: DateKey | null; end: DateKey | null }) {
  const t = useTranslations("Trips");
  const len = tripLength(start, end);
  if (!len) return null;
  return <>{t("length", { days: len.days, nights: len.nights })}</>;
}

export const money = (n: number | null) => (n === null ? "" : formatBaht(Math.round(n)));

/** Countries and cities as chips: type one, press Enter or comma. */
export function PlacesInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const t = useTranslations("Trips");
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim().replace(/,$/, "").slice(0, 60);
    if (v && !value.includes(v) && value.length < 12) onChange([...value, v]);
    setText("");
  };
  return (
    <div className={`${field} flex flex-wrap items-center gap-1.5 px-2 py-1.5`}>
      {value.map((p) => (
        <span key={p} className="inline-flex h-7 items-center gap-1 rounded-full bg-ink px-3 text-[13px] text-paper">
          {p}
          <button type="button" aria-label={t("removePlace", { place: p })} onClick={() => onChange(value.filter((x) => x !== p))} className="ml-0.5 opacity-70 hover:opacity-100">
            ×
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
        placeholder={value.length ? t("addPlace") : t("placesPlaceholder")}
        aria-label={t("where")}
        className="min-w-32 flex-1 bg-transparent px-1 py-1 text-sm outline-none"
      />
    </div>
  );
}

/** A picture area: the photo when there is one, else a soft tile with a label. */
export function Photo({ url, label, className }: { url?: string; label?: string; className: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`${className} object-cover`} />;
  }
  return (
    <div className={`${className} flex items-center justify-center bg-sage-tint text-center text-xs text-muted`}>
      {label}
    </div>
  );
}

/** Picks an image file, showing what is there now. */
export function PhotoPicker({
  url,
  onPick,
  onClear,
  label,
}: {
  url?: string;
  onPick: (f: File) => void;
  onClear?: () => void;
  label: string;
}) {
  const t = useTranslations("Trips");
  return (
    <div className="flex items-center gap-3">
      <Photo url={url} label="" className="h-14 w-20 shrink-0 rounded-lg" />
      <label className={`${ghostBtn} cursor-pointer`}>
        {url ? t("changePhoto") : label}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPick(f);
            e.target.value = "";
          }}
        />
      </label>
      {url && onClear && (
        <button type="button" onClick={onClear} className="text-xs font-medium text-clay">
          {t("removePhoto")}
        </button>
      )}
    </div>
  );
}

export function Soon() {
  const t = useTranslations("Trips");
  return <span className="rounded-full bg-amber/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{t("soon")}</span>;
}
