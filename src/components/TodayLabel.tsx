"use client";

import { useSyncExternalStore } from "react";

// The date depends on the visitor's clock and time zone, so it is rendered
// on the client only (the server renders nothing for it).
const subscribe = () => () => {};

export function TodayLabel({ format }: { format: "short" | "long" }) {
  const label = useSyncExternalStore(
    subscribe,
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: format,
        month: "long",
        day: "numeric",
      }),
    () => "",
  );
  return <>{label}</>;
}
