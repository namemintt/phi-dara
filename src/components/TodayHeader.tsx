"use client";

import { useMessages, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { dayIndex, greetingKey } from "@/lib/encouragement";
import { useProfile } from "./ProfileProvider";
import { TodayLabel } from "./TodayLabel";

const subscribe = () => () => {};
// Snapshot = the current minute; stable within a render pass.
const nowKey = () => Math.floor(Date.now() / 60_000);

export function TodayHeader() {
  const name = useProfile()?.name;
  const t = useTranslations("Greeting");
  const lines = useMessages().Encouragement as unknown as string[];
  const minute = useSyncExternalStore(subscribe, nowKey, () => null);

  if (minute === null) {
    // Server render: keep the space, fill in on the client.
    return <div className="h-[132px]" aria-hidden="true" />;
  }
  const now = new Date(minute * 60_000);
  const greeting = t(greetingKey(now));
  const line = lines[dayIndex(now, lines.length)];

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-[44px]">
        {name ? t("withName", { greeting, name }) : greeting}
      </h1>
      <p className="text-[17px] text-ink-soft">{line}</p>
      <p className="text-sm text-muted">
        <TodayLabel format="long" />
      </p>
    </div>
  );
}
