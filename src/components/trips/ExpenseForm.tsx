"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate, type DateKey } from "@/lib/dates";
import { EXPENSE_CATEGORIES, sharesAddUp, splitEqually, type ExpenseCategory, type SplitMode, type TripExpense } from "@/lib/tripBudget";
import { initial as initialOf, parseCost, type TripMember } from "@/lib/trips";
import { PhotoPicker, field, ghostBtn, money, primaryBtn } from "./parts";

export const CATEGORY_DOT: Record<ExpenseCategory, string> = {
  flights: "#5B7894",
  stays: "#4F6F5A",
  transport: "#C99A3B",
  activities: "#8C7BB0",
  food: "#B5644A",
  shopping: "#B0607A",
  other: "#9AA39C",
};

export type ExpenseDraft = {
  expense: TripExpense;
  /** member id → typed amount (By amount) */
  amounts: Record<string, string>;
  /** who is in the split (Equally uses everyone, Only some uses these) */
  people: string[];
};

export function draftFor(expense: TripExpense, members: TripMember[], shares: { member_id: string; amount: number }[]): ExpenseDraft {
  const has = shares.length > 0;
  return {
    expense,
    amounts: Object.fromEntries(shares.map((s) => [s.member_id, String(s.amount)])),
    people: has ? shares.filter((s) => s.amount > 0).map((s) => s.member_id) : members.map((m) => m.id),
  };
}

/** Works out the split the form describes, or null while it doesn't add up. */
export function splitOf(d: ExpenseDraft, members: TripMember[], amount: number | null) {
  if (!amount || amount <= 0) return null;
  const mode = d.expense.split_mode;
  if (mode === "amount") {
    const rows = members
      .map((m) => ({ member_id: m.id, amount: d.amounts[m.id]?.trim() ? parseCost(d.amounts[m.id]) : 0 }))
      .filter((r): r is { member_id: string; amount: number } => r.amount !== null);
    if (rows.length !== members.length) return null;
    const used = rows.filter((r) => r.amount > 0);
    return used.length && sharesAddUp(amount, used) ? used : null;
  }
  const ids = mode === "equal" ? members.map((m) => m.id) : members.map((m) => m.id).filter((id) => d.people.includes(id));
  return ids.length ? splitEqually(amount, ids) : null;
}

/**
 * Add or edit a trip expense: how much, what, who paid, how it's split.
 * `compact` is the quick-add row on the Budget page; details fold away.
 */
export function ExpenseForm({
  initial,
  members,
  dates,
  me,
  inMoney,
  slipUrl,
  compact = false,
  onSave,
  onDelete,
}: {
  initial: ExpenseDraft;
  members: TripMember[];
  dates: DateKey[];
  me: TripMember | null;
  inMoney: boolean;
  slipUrl?: string;
  compact?: boolean;
  onSave: (expense: TripExpense, split: { member_id: string; amount: number }[], addToMoney: boolean, slip: File | null, clearSlip: boolean) => Promise<boolean>;
  onDelete?: () => void;
}) {
  const t = useTranslations("Trips.budget");
  const tt = useTranslations("Trips");
  const [d, setD] = useState(initial);
  const [amountText, setAmountText] = useState(initial.expense.amount ? String(initial.expense.amount) : "");
  const [toMoney, setToMoney] = useState(inMoney || (!initial.expense.title && rememberMoney()));
  const [more, setMore] = useState(!compact);
  const [slip, setSlip] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | undefined>(slipUrl);
  const [cleared, setCleared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const e = d.expense;
  const set = (p: Partial<TripExpense>) => setD((x) => ({ ...x, expense: { ...x.expense, ...p } }));
  const amount = amountText.trim() ? parseCost(amountText) : null;
  const badAmount = Boolean(amountText.trim()) && (amount === null || amount <= 0);
  const split = splitOf(d, members, amount);
  const myShare = me ? (split?.find((s) => s.member_id === me.id)?.amount ?? 0) : 0;
  const typedSum = members.reduce((s, m) => s + (parseCost(d.amounts[m.id] ?? "") ?? 0), 0);
  const label = "text-xs font-semibold uppercase tracking-wide text-muted";
  const chip = (on: boolean) =>
    `h-8 rounded-full border px-3 text-sm font-medium ${on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-sage"}`;

  const reset = () => {
    setD({ ...initial, expense: { ...initial.expense, id: crypto.randomUUID() } });
    setAmountText("");
    setSlip(null);
    setPreview(undefined);
    setCleared(false);
  };

  return (
    <form
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!split || !amount || !e.title.trim() || busy) return;
        setBusy(true);
        if (!compact || !inMoney) storeMoney(toMoney);
        const ok = await onSave({ ...e, title: e.title.trim().slice(0, 120), amount }, split, toMoney && myShare > 0, slip, cleared);
        setBusy(false);
        if (ok && compact) reset();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
        <input
          inputMode="decimal"
          aria-label={t("amount")}
          value={amountText}
          onChange={(x) => setAmountText(x.target.value)}
          placeholder="฿ 0"
          className={`${field} w-full min-w-0 text-[15px] font-semibold`}
        />
        <input
          aria-label={t("what")}
          value={e.title}
          maxLength={120}
          onChange={(x) => set({ title: x.target.value })}
          placeholder={t("whatPlaceholder")}
          className={`${field} w-full min-w-0 text-[15px]`}
        />
        <label className="col-span-2 flex min-w-0 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-sm">
          <span className="shrink-0 text-muted">{t("paidBy")}</span>
          <select aria-label={t("paidBy")} value={e.paid_by} onChange={(x) => set({ paid_by: x.target.value })} className="h-9 min-w-0 flex-1 bg-transparent outline-none">
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === me?.id ? t("you") : (m.display_name ?? m.email)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {badAmount && <p className="-mt-1 text-xs text-clay">{t("badAmount")}</p>}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted">{t("split")}</span>
        {(["equal", "amount", "some"] as SplitMode[]).map((m) => (
          <button key={m} type="button" aria-pressed={e.split_mode === m} onClick={() => set({ split_mode: m })} className={chip(e.split_mode === m)}>
            {m === "equal" ? t("equally", { n: members.length }) : t(`mode.${m}`)}
          </button>
        ))}
      </div>

      {e.split_mode !== "equal" && (
        <ul className="flex flex-col gap-1 rounded-xl border border-line bg-card p-2">
          {members.map((m) => {
            const on = d.people.includes(m.id);
            const name = m.id === me?.id ? t("you") : (m.display_name ?? m.email);
            return (
              <li key={m.id} className="flex items-center gap-2 px-1 py-0.5 text-sm">
                {e.split_mode === "some" ? (
                  <label className="flex flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => setD((x) => ({ ...x, people: on ? x.people.filter((p) => p !== m.id) : [...x.people, m.id] }))}
                      className="h-4 w-4 accent-[var(--sage)]"
                    />
                    <span className="truncate">{name}</span>
                    <span className="ml-auto text-muted">{on ? money(split?.find((s) => s.member_id === m.id)?.amount ?? 0) : ""}</span>
                  </label>
                ) : (
                  <>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-tint text-[11px] font-semibold">{initialOf(m)}</span>
                    <span className="flex-1 truncate">{name}</span>
                    <input
                      inputMode="decimal"
                      aria-label={t("shareOf", { name })}
                      value={d.amounts[m.id] ?? ""}
                      onChange={(x) => setD((y) => ({ ...y, amounts: { ...y.amounts, [m.id]: x.target.value } }))}
                      placeholder="0"
                      className={`${field} w-28 py-1.5 text-right`}
                    />
                  </>
                )}
              </li>
            );
          })}
          {e.split_mode === "amount" && amount ? (
            <li className={`px-1 pt-1 text-right text-xs ${split ? "text-muted" : "text-clay"}`}>
              {split ? t("addsUp") : t("leftToSplit", { left: money(Math.round((amount - typedSum) * 100) / 100) })}
            </li>
          ) : null}
          {e.split_mode === "some" && !d.people.length && <li className="px-1 text-xs text-clay">{t("pickSomeone")}</li>}
        </ul>
      )}

      {compact && !more && (
        <button type="button" onClick={() => setMore(true)} className="self-start text-xs font-medium text-sage">
          + {t("moreDetails")}
        </button>
      )}
      {more && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={e.category === c} onClick={() => set({ category: c })} className={`${chip(e.category === c)} inline-flex items-center gap-1.5`}>
                <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_DOT[c] }} />
                {t(`cat.${c}`)}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className={label}>{t("date")}</span>
            <input
              type="date"
              value={e.date}
              onChange={(x) => x.target.value && set({ date: x.target.value })}
              list={dates.length ? "trip-dates" : undefined}
              className={field}
            />
            {dates.length > 0 && (
              <datalist id="trip-dates">
                {dates.map((x) => (
                  <option key={x} value={x}>
                    {formatDate(x, { weekday: "short", month: "short", day: "numeric" })}
                  </option>
                ))}
              </datalist>
            )}
          </label>
          <div className="flex flex-col gap-1">
            <span className={label}>{t("slip")}</span>
            <PhotoPicker
              url={preview}
              label={t("addSlip")}
              onPick={(f) => {
                setSlip(f);
                setPreview(URL.createObjectURL(f));
                setCleared(false);
              }}
              onClear={() => {
                setSlip(null);
                setPreview(undefined);
                setCleared(true);
              }}
            />
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {me && (
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={toMoney} onChange={(x) => setToMoney(x.target.checked)} className="h-4 w-4 accent-[var(--sage)]" />
            {myShare > 0 ? t("addMyShareAmount", { amount: money(myShare) }) : t("addMyShare")}
          </label>
        )}
        {onDelete &&
          (confirm ? (
            <span className="flex items-center gap-2 text-sm">
              {tt("confirmDeleteItem")}
              <button type="button" onClick={onDelete} className="font-semibold text-clay">
                {tt("delete")}
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="text-muted">
                {tt("cancel")}
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className={`${ghostBtn} text-clay`}>
              {tt("delete")}
            </button>
          ))}
        <button type="submit" disabled={!split || !e.title.trim() || busy} className={`${primaryBtn} ml-auto ${compact ? "h-9" : ""}`}>
          {busy ? tt("saving") : compact ? tt("add") : tt("save")}
        </button>
      </div>
    </form>
  );
}

// Whether "Add my share to Money" starts ticked: the last choice, per device.
const KEY = "trip-share-to-money";
function rememberMoney() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
function storeMoney(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}
