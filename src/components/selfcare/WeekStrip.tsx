"use client";

import { useTranslations } from "next-intl";
import { formatDate, type DateKey } from "@/lib/dates";
import { ChevronLeft, ChevronRight } from "../tasks/DateNav";

export type DayProgress = { done: number; total: number };

function Ring({ value, active }: { value: number | null; active: boolean }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" className={active ? "stroke-white/30" : "stroke-line"} />
      {value !== null && value > 0 && (
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${c * value} ${c}`}
          transform="rotate(-90 18 18)"
          className={active ? "stroke-white" : "stroke-sage"}
        />
      )}
    </svg>
  );
}

/** Seven days with a progress ring each; tap a day to show it. */
export function WeekStrip({
  days,
  selected,
  today,
  progress,
  onSelect,
  onShiftWeek,
  onToday,
}: {
  days: DateKey[];
  selected: DateKey;
  today: DateKey;
  progress: (day: DateKey) => DayProgress;
  onSelect: (day: DateKey) => void;
  onShiftWeek: (dir: -1 | 1) => void;
  onToday: () => void;
}) {
  const t = useTranslations("SelfCare");
  const arrow = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-card hover:border-sage";
  return (
    <div className="flex items-center gap-2 rounded-[var(--radius-card)] border border-line bg-card p-2 sm:gap-3 sm:p-3">
      <button type="button" aria-label={t("prevWeek")} onClick={() => onShiftWeek(-1)} className={arrow}>
        <ChevronLeft />
      </button>
      <div className="grid flex-1 grid-cols-7 gap-1">
        {days.map((day) => {
          const p = progress(day);
          const active = day === selected;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              aria-label={`${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}: ${p.done}/${p.total}`}
              onClick={() => onSelect(day)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 ${
                active ? "bg-sage text-white dark:text-paper" : "hover:bg-paper"
              }`}
            >
              <span className={`text-[11px] font-medium uppercase ${active ? "" : "text-muted"}`}>
                {formatDate(day, { weekday: "narrow" })}
              </span>
              <span className="relative flex items-center justify-center">
                <Ring value={p.total ? p.done / p.total : null} active={active} />
                <span className={`absolute text-xs font-semibold ${day === today && !active ? "text-sage" : ""}`}>
                  {Number(day.slice(8))}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" aria-label={t("nextWeek")} onClick={() => onShiftWeek(1)} className={arrow}>
        <ChevronRight />
      </button>
      <button
        type="button"
        onClick={onToday}
        className="hidden h-9 shrink-0 rounded-full border border-line px-4 text-sm font-medium hover:border-sage sm:block"
      >
        {t("today")}
      </button>
    </div>
  );
}
