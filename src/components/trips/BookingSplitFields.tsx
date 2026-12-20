"use client";

import { useTranslations } from "next-intl";
import { bookingShares, type BookingSplit, type ExpenseShare, type TripExpense } from "@/lib/tripBudget";
import { memberTint, initial, parseCost, type TripMember } from "@/lib/trips";
import { field, money } from "./parts";

/** The form's split state: on/off plus the split itself, and typed amounts as text. */
export type SplitDraft = BookingSplit & { on: boolean; text: Record<string, string> };

/** Starts the split from a linked expense, or with everyone in and me paying. */
export function splitDraftFor(
  members: TripMember[],
  myMemberId: string | null,
  perPerson: boolean,
  linked: { expense: TripExpense; shares: ExpenseShare[] } | null,
): SplitDraft {
  if (linked) {
    const used = linked.shares.filter((s) => s.amount > 0);
    const how: BookingSplit["how"] = linked.expense.split_mode === "amount" ? "amount" : perPerson ? "perPerson" : "equal";
    return {
      on: true,
      paidBy: linked.expense.paid_by,
      how,
      people: used.map((s) => s.member_id),
      typed: Object.fromEntries(used.map((s) => [s.member_id, s.amount])),
      text: Object.fromEntries(used.map((s) => [s.member_id, String(s.amount)])),
    };
  }
  return {
    on: false,
    paidBy: myMemberId ?? members[0]?.id ?? "",
    how: perPerson ? "perPerson" : "equal",
    people: members.map((m) => m.id),
    typed: {},
    text: {},
  };
}

/** Turns typed text into numbers; null while a typed amount isn't a number. */
export function readSplit(d: SplitDraft): BookingSplit | null {
  if (d.how !== "amount") return d;
  const typed: Record<string, number> = {};
  for (const id of d.people) {
    const v = d.text[id]?.trim() ? parseCost(d.text[id]) : 0;
    if (v === null) return null;
    typed[id] = v;
  }
  return { ...d, typed };
}

/** "Split with the trip" inside the booking form. */
export function BookingSplitFields({
  draft,
  set,
  members,
  myMemberId,
  price,
  perPerson,
}: {
  draft: SplitDraft;
  set: (p: Partial<SplitDraft>) => void;
  members: TripMember[];
  myMemberId: string | null;
  price: number | null;
  perPerson: boolean;
}) {
  const t = useTranslations("Trips.split");
  const label = "text-xs font-semibold uppercase tracking-wide text-muted";
  const name = (m: TripMember) => (m.id === myMemberId ? t("you") : (m.display_name ?? m.email.split("@")[0]));
  // "Mint owes you ฿778": lower-case "you" inside a sentence.
  const payerName = (m: TripMember) => (m.id === myMemberId ? t("youLower") : name(m));
  const read = readSplit(draft);
  const result = read && price ? bookingShares(price, read) : null;
  const shareOf = (id: string) => result?.shares.find((s) => s.member_id === id)?.amount;
  const payer = members.find((m) => m.id === draft.paidBy);
  const owing = result?.ok ? result.shares.filter((s) => s.member_id !== draft.paidBy && s.amount > 0) : [];
  const noPrice = !price || price <= 0;
  const equalLabel = perPerson ? t("perPerson") : t("equally");
  const equalHow: BookingSplit["how"] = perPerson ? "perPerson" : "equal";

  const toggle = (id: string) =>
    set({ people: draft.people.includes(id) ? draft.people.filter((x) => x !== id) : members.map((m) => m.id).filter((x) => x === id || draft.people.includes(x)) });

  return (
    <div className={`rounded-2xl border p-3.5 ${draft.on ? "border-sage bg-sage-tint/40" : "border-line"}`}>
      <label className="flex items-center gap-2.5 text-[15px] font-semibold">
        <input
          type="checkbox"
          role="switch"
          checked={draft.on}
          disabled={noPrice && !draft.on}
          onChange={(e) => set({ on: e.target.checked })}
          className="h-4 w-4 accent-[var(--sage)]"
        />
        {t("title")}
      </label>
      {!draft.on && <p className="mt-1 pl-6 text-xs text-muted">{noPrice ? t("needPrice") : t("hint")}</p>}

      {draft.on && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:items-end">
            <label className="flex flex-col gap-1">
              <span className={label}>{t("paidBy")}</span>
              <select value={draft.paidBy} onChange={(e) => set({ paidBy: e.target.value })} className={field}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {name(m)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1">
              <span className={label}>{t("how")}</span>
              <div role="radiogroup" aria-label={t("how")} className="flex rounded-full border border-line bg-card p-0.5 text-[13px]">
                {(
                  [
                    [equalHow, equalLabel],
                    ["amount", t("byAmount")],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={draft.how === k}
                    onClick={() => set({ how: k })}
                    className={`h-8 flex-1 rounded-full px-3 ${draft.how === k ? "bg-ink text-paper" : "text-ink-soft"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className={label}>
              {draft.how === "perPerson"
                ? t("ticketsFor", { count: draft.people.length, total: money(result?.total ?? 0) })
                : t("whosIn", { count: draft.people.length, all: members.length })}
            </span>
            <ul className="mt-1 flex flex-col">
              {members.map((m, i) => {
                const inIt = draft.people.includes(m.id);
                const share = shareOf(m.id);
                return (
                  <li key={m.id} className={`flex items-center gap-2.5 border-b border-line py-1.5 text-sm last:border-0 ${inIt ? "" : "opacity-55"}`}>
                    <input type="checkbox" checked={inIt} onChange={() => toggle(m.id)} aria-label={name(m)} className="h-4 w-4 accent-[var(--sage)]" />
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold" style={{ background: memberTint(i) }}>
                      {initial(m)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {name(m)}
                      {m.id === draft.paidBy && <span className="text-xs text-muted"> ({t("paid")})</span>}
                    </span>
                    {inIt && draft.how === "amount" ? (
                      <input
                        inputMode="decimal"
                        value={draft.text[m.id] ?? ""}
                        onChange={(e) => set({ text: { ...draft.text, [m.id]: e.target.value } })}
                        aria-label={t("shareOf", { name: name(m) })}
                        placeholder="฿"
                        className={`${field} h-8 w-28 py-1 text-right`}
                      />
                    ) : (
                      <span className="font-semibold">{inIt && share !== undefined ? money(share) : "–"}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {draft.people.length === 0 ? (
            <p className="text-xs text-clay">{t("pickSomeone")}</p>
          ) : result && !result.ok ? (
            <p className="text-xs text-clay">{t("notAddUp", { total: money(price ?? 0) })}</p>
          ) : owing.length > 0 && payer ? (
            <p className="text-[13px] font-semibold text-sage">
              {owing.length === 1
                ? t("oneOwes", { name: name(members.find((m) => m.id === owing[0].member_id)!), payer: payerName(payer), amount: money(owing[0].amount) })
                : new Set(owing.map((o) => o.amount)).size === 1
                  ? t("eachOwes", { names: owing.map((o) => name(members.find((m) => m.id === o.member_id)!)).join(", "), payer: payerName(payer), amount: money(owing[0].amount) })
                  : t("othersOwe", { payer: payerName(payer) })}
            </p>
          ) : null}
          <p className="text-xs text-muted">{t("goesToBudget")}</p>
        </div>
      )}
    </div>
  );
}
