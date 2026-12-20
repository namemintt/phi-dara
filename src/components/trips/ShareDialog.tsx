"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toggle } from "@/components/Toggle";
import { LinkIcon } from "@/components/icons";
import { isEmail, memberName, type TripMember, type TripRole } from "@/lib/trips";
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
  const [byName, setByName] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Exclude<TripRole, "owner">>("editor");
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const taken = emailTaken(api.members, email);
  const nameTaken = api.members.some((m) => memberName(m).toLowerCase() === name.trim().toLowerCase());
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
        <div role="radiogroup" aria-label={t("addHow")} className="-mb-2 flex w-fit rounded-full border border-line bg-paper p-0.5 text-[13px]">
          {([false, true] as const).map((v) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={byName === v}
              onClick={() => setByName(v)}
              className={`h-8 rounded-full px-3.5 ${byName === v ? "bg-ink text-paper" : "text-ink-soft"}`}
            >
              {v ? t("addByName") : t("addByEmail")}
            </button>
          ))}
        </div>
      )}

      {owner && byName && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() || nameTaken) return;
            if (await api.addByName(name)) setName("");
          }}
          className="flex flex-col gap-1.5"
        >
          <div className="flex flex-wrap gap-2">
            <input
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("nameOnlyPlaceholder")}
              aria-label={t("nameOnly")}
              className={`${field} min-w-0 flex-1`}
            />
            <button type="submit" disabled={!name.trim() || nameTaken} className={primaryBtn}>
              {t("add")}
            </button>
          </div>
          {nameTaken && <p className="text-xs text-clay">{t("nameTaken")}</p>}
          <p className="text-xs text-muted">{t("nameOnlyHow")}</p>
        </form>
      )}

      {owner && !byName && (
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
                  {memberName(m)}
                  {m.user_id === api.me && <span className="text-muted"> · {t("you")}</span>}
                </span>
                {m.email ? (
                  <span className="truncate text-xs text-muted">{m.user_id ? m.email : t("invitedNotJoined", { email: m.email })}</span>
                ) : (
                  <span className="truncate text-xs text-muted">{t("nameOnlyNote")}</span>
                )}
                {owner && !m.email && <AddEmail member={m} />}
              </span>
              {m.role === "owner" ? (
                <span className="text-sm text-muted">{t("role.owner")}</span>
              ) : owner ? (
                <span className="flex items-center gap-1">
                  {m.email && <RolePicker value={m.role} onChange={(r) => api.setRole(m.id, r)} />}
                  <button type="button" aria-label={t("removePerson", { name: memberName(m) })} onClick={() => api.removeMember(m.id)} className="h-8 w-8 rounded-full text-muted hover:bg-clay/10 hover:text-clay">
                    ×
                  </button>
                </span>
              ) : (
                <span className="text-sm text-muted">{m.email ? t(`role.${m.role}`) : ""}</span>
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

function emailTaken(members: TripMember[], email: string) {
  const e = email.trim().toLowerCase();
  return Boolean(e) && members.some((m) => m.email?.toLowerCase() === e);
}

/** For a name-only person: add their email so they can join when they sign in. */
function AddEmail({ member }: { member: TripMember }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const taken = emailTaken(api.members, email);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-fit text-xs font-medium text-sage hover:underline">
        + {t("addEmail")}
      </button>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!isEmail(email) || taken) return;
        if (await api.setMemberEmail(member.id, email)) setOpen(false);
      }}
      className="mt-1 flex flex-col gap-1"
    >
      <span className="flex gap-1.5">
        <input
          type="email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("inviteEmail")}
          aria-label={t("emailFor", { name: memberName(member) })}
          className={`${field} h-9 min-w-0 flex-1 py-1 text-sm`}
        />
        <button type="submit" disabled={!isEmail(email) || taken} className={`${ghostBtn} h-9 px-3 text-sm`}>
          {t("save")}
        </button>
      </span>
      {taken && <span className="text-xs text-clay">{t("alreadyOn")}</span>}
    </form>
  );
}
