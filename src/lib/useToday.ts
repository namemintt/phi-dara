"use client";

import { useSyncExternalStore } from "react";
import { toKey, type DateKey } from "./dates";

// Re-check once a minute so the page rolls over at midnight.
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

/** Today's local date key, or null during the server render. */
export function useToday(): DateKey | null {
  return useSyncExternalStore(subscribe, () => toKey(new Date()), () => null);
}
