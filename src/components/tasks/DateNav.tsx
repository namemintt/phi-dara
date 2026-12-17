"use client";

import { useTranslations } from "next-intl";

export const ChevronLeft = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M15 6l-6 6 6 6" />
  </svg>
);
export const ChevronRight = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** ‹ Today › plus a two-way view switch. */
export function DateNav<V extends string>({
  onPrev,
  onNext,
  onToday,
  views,
  view,
  onView,
}: {
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  views: { key: V; label: string }[];
  view: V;
  onView: (v: V) => void;
}) {
  const t = useTranslations("Tasks");
  const round = "flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card hover:border-sage";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-label={t("previous")} onClick={onPrev} className={round}>
        <ChevronLeft />
      </button>
      <button type="button" onClick={onToday} className="h-9 rounded-full border border-line bg-card px-4 text-sm font-medium hover:border-sage">
        {t("today")}
      </button>
      <button type="button" aria-label={t("next")} onClick={onNext} className={round}>
        <ChevronRight />
      </button>
      <div role="tablist" className="ml-1 flex rounded-full border border-line bg-card p-0.5">
        {views.map((v) => (
          <button
            key={v.key}
            type="button"
            role="tab"
            aria-selected={view === v.key}
            onClick={() => onView(v.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${
              view === v.key ? "bg-sage text-white dark:text-paper" : "text-muted hover:text-ink"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ErrorNote({ message, onClose }: { message: string; onClose: () => void }) {
  const t = useTranslations("Tasks");
  return (
    <div role="alert" className="flex items-center gap-3 rounded-xl border border-clay/40 bg-clay/10 px-4 py-2 text-sm text-clay">
      <span className="flex-1">{t("saveError", { message })}</span>
      <button type="button" onClick={onClose} className="font-medium underline">
        {t("dismiss")}
      </button>
    </div>
  );
}
