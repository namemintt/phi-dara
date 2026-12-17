"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Modal } from "../top/Modal";
import { PlatformBadge, socialCard } from "./parts";
import { useSocial } from "./SocialProvider";
import { CONNECTABLE, PLATFORM_INFO, type SocialAccount } from "@/lib/social";

const ago = (iso: string | null) => {
  if (!iso) return null;
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

/** Instagram and Facebook links for the current brand. */
export function Connections({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("Social");
  const { accounts, connect, disconnect, syncNow, brand } = useSocial();
  const [syncing, setSyncing] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!brand) return null;

  return (
    <section className={compact ? "flex flex-col gap-2" : `${socialCard} flex flex-col gap-3`}>
      <div className="flex items-center gap-2">
        <h2 className={compact ? "text-sm font-medium" : "text-base font-semibold"}>{t("connected")}</h2>
        {accounts.length > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={async () => {
              setSyncing(true);
              await syncNow();
              setSyncing(false);
            }}
            className="ml-auto rounded-full border border-line px-3 py-1 text-xs font-medium hover:bg-sage-tint disabled:opacity-60"
          >
            {syncing ? t("syncing") : `↻ ${t("syncNow")}`}
          </button>
        )}
      </div>
      {!compact && <p className="text-sm text-muted">{t("connectHint")}</p>}
      <ul className="flex flex-col gap-2">
        {CONNECTABLE.map((p) => {
          const acct = accounts.find((a) => a.platform === p);
          return (
            <li key={p} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
              <PlatformBadge platform={p} />
              {acct ? (
                <Linked acct={acct} />
              ) : (
                <span className="flex-1 text-sm text-muted">{t("notConnected", { platform: PLATFORM_INFO[p].name })}</span>
              )}
              {acct ? (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm !== acct.id) return setConfirm(acct.id);
                    disconnect(acct.id);
                    setConfirm(null);
                  }}
                  className="text-xs font-medium text-muted hover:text-clay"
                >
                  {confirm === acct.id ? t("disconnectConfirm") : t("disconnect")}
                </button>
              ) : (
                <button type="button" onClick={() => connect(p)} className="rounded-full bg-sage px-3 py-1 text-xs font-semibold text-white dark:text-paper">
                  {t("connect")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Linked({ acct }: { acct: SocialAccount }) {
  const t = useTranslations("Social");
  return (
    <span className="min-w-0 flex-1 text-sm">
      <span className="block truncate font-medium">{acct.username ? `@${acct.username}` : acct.name}</span>
      <span className={`block truncate text-xs ${acct.last_error ? "text-clay" : "text-muted"}`}>
        {acct.last_error ? t("syncError", { error: acct.last_error }) : acct.last_synced_at ? t("syncedAgo", { ago: ago(acct.last_synced_at)! }) : t("waitingSync")}
      </span>
    </span>
  );
}

/**
 * Reads ?meta=… after coming back from Instagram/Facebook: shows what happened
 * and, when Facebook returned several Pages, lets the person pick one.
 */
export function MetaReturn() {
  const t = useTranslations("Social");
  const api = useSocial();
  const [result, setResult] = useState<{ kind: string; why: string | null } | null>(null);
  const [pages, setPages] = useState<{ id: string; name: string; picture: string | null }[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const kind = q.get("meta");
    if (!kind) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (kind === "pick-page") {
      api.meta<{ pages: { id: string; name: string; picture: string | null }[] }>({ action: "pages" }).then(
        (r) => setPages(r.pages),
        (e) => setResult({ kind: "error", why: (e as Error).message }),
      );
    } else {
      // Defer so this isn't a state update straight inside the effect.
      queueMicrotask(() => setResult({ kind, why: q.get("why") }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!result || result.kind === "error") return;
    const id = setTimeout(() => setResult(null), 5000);
    return () => clearTimeout(id);
  }, [result]);

  const text =
    result &&
    ({
      "ig-connected": t("igConnected"),
      "fb-connected": t("fbConnected"),
      cancelled: t("metaCancelled"),
      expired: t("metaExpired"),
      "no-pages": t("noPages"),
    }[result.kind] ??
      t("metaError", { why: result.why ?? "" }));

  return (
    <>
      {text && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-xl border px-4 py-2 text-sm ${result?.kind === "error" ? "border-clay/40 bg-clay/10 text-clay" : "border-sage/40 bg-sage-tint/60 text-ink"}`}
        >
          <span className="flex-1">{text}</span>
          <button type="button" onClick={() => setResult(null)} className="font-medium underline">
            {t("ok")}
          </button>
        </div>
      )}
      <Modal open={pages !== null} onClose={() => setPages(null)} label={t("pickPage")}>
        <div className="flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight">{t("pickPage")}</h2>
          <p className="text-sm text-muted">{t("pickPageHint")}</p>
          <ul className="flex flex-col gap-2">
            {(pages ?? []).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await api.meta({ action: "pick", pageId: p.id });
                      setResult({ kind: "fb-connected", why: null });
                      await api.syncNow();
                    } catch (e) {
                      setResult({ kind: "error", why: (e as Error).message });
                    }
                    setBusy(false);
                    setPages(null);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left hover:border-sage disabled:opacity-60"
                >
                  {p.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.picture} alt="" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <PlatformBadge platform="fb" />
                  )}
                  <span className="font-medium">{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </>
  );
}
