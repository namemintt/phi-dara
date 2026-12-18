"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toggle } from "@/components/Toggle";
import { LinkIcon } from "@/components/icons";
import { isEmail, type TripRole } from "@/lib/trips";
import { Avatar, field, ghostBtn, primaryBtn } from "./parts";
import { useTrip } from "./TripProvider";

/** Who is on the trip, what they may do, and the read-only link. */
export function ShareDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const router = useRouter();
  const trip = api.trip!;
  const owner = api.role === "owner";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Exclude<TripRole, "owner">>("editor");
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const taken = api.members.some((m) => m.email.toLowerCase() === email.trim().toLowerCase());
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/t/${trip.share_token}`;
  const mine = api.members.find((m) => m.user_id === api.me);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <h2 className="text-lg font-semibold">{t("shareTitle", { name: trip.name })}</h2>
        <button type="button" aria-label={t("close")} onClick={onClose} className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-line">
          ×
        </button>
      </div>

      {owner && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!isEmail(email) || taken) return;
            if (await api.invite(email, role)) setEmail("");
          }}
          className="flex flex-col gap-1.5"
        >
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("inviteEmail")}
              aria-label={t("inviteEmail")}
              className={`${field} min-w-0 flex-1`}
            />
            <RolePicker value={role} onChange={setRole} />
            <button type="submit" disabled={!isEmail(email) || taken} className={primaryBtn}>
              {t("invite")}
            </button>
          </div>
          {taken && <p className="text-xs text-clay">{t("alreadyOn")}</p>}
          <p className="text-xs text-muted">{t("inviteHow")}</p>
        </form>
      )}

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{t("people")}</p>
        <ul className="flex flex-col">
          {api.members.map((m, i) => (
            <li key={m.id} className="flex min-h-14 items-center gap-3 border-b border-line py-2 last:border-0">
              <Avatar member={m} index={i} size={32} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">
                  {m.display_name ?? m.email.split("@")[0]}
                  {m.user_id === api.me && <span className="text-muted"> · {t("you")}</span>}
                </span>
                <span className="truncate text-xs text-muted">{m.user_id ? m.email : t("invitedNotJoined", { email: m.email })}</span>
              </span>
              {m.role === "owner" ? (
                <span className="text-sm text-muted">{t("role.owner")}</span>
              ) : owner ? (
                <span className="flex items-center gap-1">
                  <RolePicker value={m.role} onChange={(r) => api.setRole(m.id, r)} />
                  <button type="button" aria-label={t("removePerson", { name: m.email })} onClick={() => api.removeMember(m.id)} className="h-8 w-8 rounded-full text-muted hover:bg-clay/10 hover:text-clay">
                    ×
                  </button>
                </span>
              ) : (
                <span className="text-sm text-muted">{t(`role.${m.role}`)}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{t("linkPrivacy")}</p>
        <div className="flex min-h-14 items-center gap-3 border-b border-line py-2">
          <span className="flex flex-1 flex-col">
            <span className="font-medium">{t("viewLink")}</span>
            <span className="text-xs text-muted">{t("viewLinkHint")}</span>
          </span>
          <Toggle checked={trip.view_link_on} disabled={!api.canEdit} label={t("viewLink")} onChange={(v) => api.updateTrip({ view_link_on: v })} />
        </div>
        <div className="flex min-h-14 items-center gap-3 py-2">
          <span className="flex flex-1 flex-col">
            <span className="font-medium">{t("showBudget")}</span>
            <span className="text-xs text-muted">{t("showBudgetHint")}</span>
          </span>
          <Toggle checked={trip.show_budget} disabled={!owner} label={t("showBudget")} onChange={(v) => api.updateTrip({ show_budget: v })} />
        </div>
        {trip.view_link_on && (
          <div className="mt-1 flex gap-2">
            <input readOnly value={link} aria-label={t("viewLink")} className={`${field} min-w-0 flex-1 text-xs`} onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className={ghostBtn}
              onClick={async () => {
                await navigator.clipboard?.writeText(link).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
            >
              <LinkIcon size={15} />
              {copied ? t("copied") : t("copyLink")}
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-muted">{t("shareNote")}</p>

      {mine && mine.role !== "owner" && (
        <div className="flex justify-end border-t border-line pt-3">
          <button
            type="button"
            onClick={async () => {
              if (!leaving) return setLeaving(true);
              if (await api.removeMember(mine.id)) router.replace("/trips");
            }}
            className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10"
          >
            {leaving ? t("confirmLeave") : t("leaveTrip")}
          </button>
        </div>
      )}
    </div>
  );
}

function RolePicker({ value, onChange }: { value: Exclude<TripRole, "owner">; onChange: (r: Exclude<TripRole, "owner">) => void }) {
  const t = useTranslations("Trips");
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as Exclude<TripRole, "owner">)}
      aria-label={t("roleLabel")}
      className="h-10 rounded-full border border-line bg-card px-3 text-sm"
    >
      <option value="editor">{t("role.editor")}</option>
      <option value="viewer">{t("role.viewer")}</option>
    </select>
  );
}
