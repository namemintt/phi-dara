"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { loadGoogleStatus, type GoogleStatus } from "./useGoogleStatus";

type Status = GoogleStatus;
const RESULTS = ["connected", "cancelled", "noscope", "error", "setup"] as const;

/** Settings card: connect or disconnect Google Calendar (read-only). */
export function GoogleSettings({ className }: { className: string }) {
  const t = useTranslations("Google");
  const param = useSearchParams().get("google");
  const result = RESULTS.find((r) => r === param) ?? null;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadGoogleStatus(reload > 0 || result !== null).then((s) => !cancelled && s && setStatus(s));
    return () => {
      cancelled = true;
    };
  }, [reload, result]);

  async function disconnect() {
    setBusy(true);
    await fetch("/api/google/disconnect", { method: "POST" }).catch(() => {});
    setBusy(false);
    setReload((n) => n + 1);
  }

  const good = result === "connected";
  return (
    <section id="google" className={`${className} scroll-mt-24`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <span className="h-3.5 w-3.5 rounded-[4px] border-2 border-work" aria-hidden />
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("settingsBody")}</p>
          {status?.connected && (
            <p className="mt-3 text-sm font-medium text-sage">
              {status.email ? t("connectedAs", { email: status.email }) : t("connectedNoEmail")}
            </p>
          )}
          {status && !status.configured && <p className="mt-3 text-sm text-muted">{t("notSetUp")}</p>}
        </div>
        {status?.connected ? (
          <button
            type="button"
            onClick={disconnect}
            disabled={busy}
            className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-clay hover:text-clay disabled:opacity-50"
          >
            {busy ? t("disconnecting") : t("disconnect")}
          </button>
        ) : (
          status?.configured && (
            <a href="/api/google/connect" className="rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-paper">
              {t("connectButton")}
            </a>
          )
        )}
      </div>
      {status?.connected && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-semibold">{t("writeTitle")}</p>
            <p className="mt-1 text-sm text-muted">{status.canWrite ? t("writeOn") : t("writeBody")}</p>
          </div>
          {!status.canWrite && (
            <a href="/api/google/connect?write=1" className="rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-paper">
              {t("writeAllow")}
            </a>
          )}
        </div>
      )}
      {result && (
        <p
          role="status"
          className={`mt-4 rounded-xl px-3 py-2 text-sm ${good ? "bg-sage-tint text-sage" : "bg-clay/10 text-clay"}`}
        >
          {t(`result_${result}`)}
        </p>
      )}
    </section>
  );
}
