"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { addDays, formatDate, weekDays, type DateKey } from "@/lib/dates";
import { useToday } from "@/lib/useToday";
import { ErrorNote } from "../tasks/DateNav";
import { DayTheme } from "./DayTheme";
import { selfCareProgress } from "./progress";
import { useSelfCare, type SelfCareApi } from "./useSelfCare";
import { WeekStrip } from "./WeekStrip";

type Props = {
  kind: "steps" | "habits";
  /** How far back to load check-ins (habits need it for streaks). */
  historyDays: number;
  children: (api: SelfCareApi, selected: DateKey, today: DateKey) => React.ReactNode;
};

/** Shared header, week strip and day theme for Routines and Habits. */
export function SelfCareFrame(props: Props) {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <Frame {...props} today={today} />;
}

function Frame({ kind, historyDays, children, today }: Props & { today: DateKey }) {
  const t = useTranslations("SelfCare");
  const [selected, setSelected] = useState<DateKey>(today);
  const days = weekDays(selected);
  const historyStart = addDays(today, -historyDays);
  const api = useSelfCare(days[0], days[6] > today ? days[6] : today, days[0] < historyStart ? days[0] : historyStart);
  const dateLabel = formatDate(selected, { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm font-semibold text-selfcare">{t(kind === "steps" ? "routinesLabel" : "habitsLabel")}</p>
        <h1 className="text-3xl font-bold tracking-tight">{selected === today ? t("today") : dateLabel}</h1>
        {selected === today && <p className="text-sm text-muted">{dateLabel}</p>}
      </div>
      <WeekStrip
        days={days}
        selected={selected}
        today={today}
        progress={(d) => selfCareProgress(api, d, kind)}
        onSelect={setSelected}
        onShiftWeek={(dir) => setSelected(addDays(selected, dir * 7))}
        onToday={() => setSelected(today)}
      />
      {kind === "steps" && (
        <DayTheme
          key={`${selected}|${api.themes.get(selected) ?? ""}`}
          date={selected}
          value={api.themes.get(selected) ?? ""}
          onSave={(v) => api.setTheme(selected, v)}
        />
      )}
      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}
      {api.loaded ? children(api, selected, today) : <p className="text-sm text-muted">{t("loading")}</p>}
    </div>
  );
}
