"use client";

import { useTranslations } from "next-intl";
import { PLATFORM_INFO, STATUS_STYLE, type Platform, type PostStatus } from "@/lib/social";

export const socialCard = "rounded-[24px] border border-line bg-card p-5";

export function PlatformBadge({ platform, className = "" }: { platform: Platform; className?: string }) {
  const info = PLATFORM_INFO[platform];
  return (
    <span title={info.name} className={`inline-flex h-5 min-w-6 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${info.badge} ${className}`}>
      {info.short}
    </span>
  );
}

export function StatusPill({ status }: { status: PostStatus }) {
  const t = useTranslations("Social");
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`}>{t(`status_${status}`)}</span>;
}

/** A row of round toggle buttons, one selected. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-full border border-line bg-card p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${value === o.value ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Platform filter chips; `null` = all. */
export function PlatformChips({
  platforms,
  value,
  onChange,
}: {
  platforms: Platform[];
  value: Platform | null;
  onChange: (p: Platform | null) => void;
}) {
  const t = useTranslations("Social");
  const chip = (on: boolean) =>
    `flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-sage-tint"}`;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className={chip(value === null)} onClick={() => onChange(null)} aria-pressed={value === null}>
        {t("all")}
      </button>
      {platforms.map((p) => (
        <button key={p} type="button" className={chip(value === p)} onClick={() => onChange(p)} aria-pressed={value === p}>
          <span className={`h-2 w-2 rounded-full ${PLATFORM_INFO[p].dot}`} />
          {PLATFORM_INFO[p].name}
        </button>
      ))}
    </div>
  );
}
