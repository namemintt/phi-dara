"use client";

import { useTranslations } from "next-intl";
import { formatTime } from "@/lib/dates";
import type { DayEvent } from "@/lib/google/events";

/** A Google event in a list: read-only, opens in Google Calendar. */
export function GoogleEventRow({ item }: { item: DayEvent }) {
  const t = useTranslations("Google");
  const when = item.time
    ? `${formatTime(item.time)}${item.endTime ? ` – ${formatTime(item.endTime)}` : ""}`
    : item.endTime
      ? t("until", { time: formatTime(item.endTime) })
      : t("allDay");
  const body = (
    <>
      <span className="mt-1 h-3 w-3 shrink-0 rounded-[4px] border-2 border-work" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{item.event.title}</span>
        <span className="block truncate text-xs text-muted">
          {when}
          {item.event.calendar && ` · ${item.event.calendar}`}
        </span>
      </span>
    </>
  );
  return item.event.link ? (
    <a
      href={item.event.link}
      target="_blank"
      rel="noreferrer"
      title={t("openInGoogle")}
      className="flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-paper"
    >
      {body}
    </a>
  ) : (
    <div className="flex items-start gap-3 px-2 py-1.5">{body}</div>
  );
}
