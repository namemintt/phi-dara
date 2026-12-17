"use client";

import { useEffect, useState } from "react";

export type GoogleStatus = { configured: boolean; connected: boolean; email: string | null; canWrite: boolean };

let cached: Promise<GoogleStatus | null> | null = null;

/** Loads /api/google/status once per page load (refresh() after connecting or disconnecting). */
export function loadGoogleStatus(refresh = false) {
  if (!cached || refresh) {
    cached = fetch("/api/google/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<GoogleStatus>) : null))
      .catch(() => null);
  }
  return cached;
}

export function useGoogleStatus() {
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadGoogleStatus().then((s) => !cancelled && setStatus(s));
    return () => {
      cancelled = true;
    };
  }, []);
  return status;
}
