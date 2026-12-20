"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Ring } from "@/components/money/Ring";
import { Modal } from "@/components/top/Modal";
import { CATEGORY_DOT, ExpenseForm, draftFor } from "@/components/trips/ExpenseForm";
import { useSignedUrls } from "@/components/trips/media";
import { useTrip } from "@/components/trips/TripProvider";
import { Avatar, card, field, ghostBtn, money, primaryBtn } from "@/components/trips/parts";
import { useBudget, type BudgetApi } from "@/components/trips/useBudget";
import { formatDate, type DateKey } from "@/lib/dates";
import {
  EXPENSE_CATEGORIES,
  balances,
  bookingCategory,
  byCategory,
  cleanPlan,
  planTotal,
  settleUp,
  type ExpenseCategory,
  type TripExpense,
} from "@/lib/tripBudget";
import { perPersonPrice, tripDates, type TripMember } from "@/lib/trips";
import { useToday } from "@/lib/useToday";

export function BudgetView() {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const trip = api.trip!;
  const isOwner = api.role === "owner";

  if (!isOwner && !trip.show_budget) {
    return (
      <section className={`${card} p-8`}>
        <h2 className="text-lg font-semibold">{t("privateTitle")}</h2>
        <p className="mt-1 max-w-lg text-sm text-muted">{t("privateBody")}</p>
      </section>
    );
  }
  return <Budget />;
}

function Budget() {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const b = useBudget();
  const members = api.members;
  const nameOf = useNames();
  const bal = useMemo(
    () =>
      balances(
        members.map((m) => m.id),
        b.expenses,
        b.shares,
        b.settlements,
      ),
    [members, b.expenses, b.shares, b.settlements],
  );

  if (!b.loaded) return <p className="text-sm text-muted">{t("loading")}</p>;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.35fr] xl:grid-cols-[0.95fr_1.5fr_1fr] [&>*]:min-w-0">
      <div className="flex flex-col gap-4">
        <Summary budget={b} />
        <Categories budget={b} />
      </div>
      <Expenses budget={b} />
      <div className="flex flex-col gap-4 lg:col-span-2 xl:col-span-1">
        <section className={`${card} p-5`}>
          <h2 className="font-semibold">{t("whoOwes")}</h2>
          <ul className="mt-2 flex flex-col">
            {members.map((m, i) => {
              const v = bal.get(m.id) ?? 0;
              return (
                <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                  <Avatar member={m} index={i} />
                  <span className="min-w-0 flex-1 truncate text-sm">{nameOf(m.id)}</span>
                  <span className={`text-sm font-semibold ${v > 0 ? "text-sage" : v < 0 ? "text-clay" : "text-muted"}`}>
                    {v > 0 ? "+" : ""}
                    {money(v)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-xs text-muted">{t("balanceHint")}</p>
        </section>
        <SettleUp budget={b} bal={bal} />
      </div>
    </div>
  );
}

/** Display names, with "You" for me. */
function useNames() {
  const api = useTrip();
  const t = useTranslations("Trips.budget");
  return (memberId: string) => {
    const m = api.members.find((x) => x.id === memberId);
    if (!m) return "?";
    return m.user_id && m.user_id === api.me ? t("you") : (m.display_name ?? m.email.split("@")[0]);
  };
}

function memberIndex(members: TripMember[], id: string) {
  return Math.max(0, members.findIndex((m) => m.id === id));
}

function Summary({ budget }: { budget: BudgetApi }) {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const total = budget.expenses.reduce((s, e) => s + e.amount, 0);
  const plan = planTotal(cleanPlan(api.trip!.budget_plan));
  const people = Math.max(1, api.members.length);
  const mine = budget.myMember ? budget.shares.filter((s) => s.member_id === budget.myMember!.id).reduce((s, x) => s + x.amount, 0) : null;
  return (
    <section className={`${card} flex items-center gap-4 p-5`}>
      <Ring value={plan ? total / plan : null} size={104}>
        {plan ? (
          <>
            <span className="text-2xl font-semibold">{Math.round((total / plan) * 100)}%</span>
            <span className="text-[11px] text-muted">{t("ofPlan")}</span>
          </>
        ) : (
          <span className="px-3 text-[11px] text-muted">{t("noPlan")}</span>
        )}
      </Ring>
      <dl className="grid min-w-0 flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 whitespace-nowrap text-sm">
        <dt className="text-muted">{t("tripTotal")}</dt>
        <dd className="text-right font-semibold">{money(total)}</dd>
        <dt className="text-muted">{t("planned")}</dt>
        <dd className="text-right font-semibold">{plan ? money(plan) : "–"}</dd>
        <dt className="border-t border-line pt-1.5 text-muted">{t("perPerson", { n: people })}</dt>
        <dd className="border-t border-line pt-1.5 text-right font-semibold">{money(total / people)}</dd>
        {mine !== null && (
          <>
            <dt className="text-muted">{t("yourShare")}</dt>
            <dd className="text-right font-semibold">{money(mine)}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

function Categories({ budget }: { budget: BudgetApi }) {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const [editing, setEditing] = useState(false);
  const spent = byCategory(budget.expenses);
  const plan = cleanPlan(api.trip!.budget_plan);
  const shown = EXPENSE_CATEGORIES.filter((c) => c !== "other" || spent.other > 0 || plan.other);
  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("byCategory")}</h2>
        {api.canEdit && (
          <button type="button" onClick={() => setEditing(true)} className={`${ghostBtn} h-8 px-3`}>
            {t("editPlan")}
          </button>
        )}
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {shown.map((c) => {
          const p = plan[c] ?? 0;
          const v = spent[c];
          const pct = p ? Math.min(1, v / p) : v ? 1 : 0;
          return (
            <li key={c} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_DOT[c] }} />
                <span className="flex-1">{t(`cat.${c}`)}</span>
                <span className={v > p && p ? "font-semibold text-clay" : "font-medium"}>{money(v)}</span>
                {p > 0 && <span className="text-xs text-muted">/ {money(p).replace("฿", "")}</span>}
              </div>
              <div className="h-1.5 rounded-full bg-sage-tint">
                <div className="h-1.5 rounded-full" style={{ width: `${pct * 100}%`, background: v > p && p ? "var(--clay)" : CATEGORY_DOT[c] }} />
              </div>
            </li>
          );
        })}
      </ul>
      <Modal open={editing} onClose={() => setEditing(false)} label={t("editPlan")}>
        {editing && <PlanForm onDone={() => setEditing(false)} />}
      </Modal>
    </section>
  );
}

function PlanForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Trips.budget");
  const tt = useTranslations("Trips");
  const api = useTrip();
  const plan = cleanPlan(api.trip!.budget_plan);
  const people = Math.max(1, api.members.length);
  // What the bookings on Overview add up to, as a starting point.
  const fromBookings = useMemo(() => {
    const out: Partial<Record<ExpenseCategory, number>> = {};
    for (const bk of api.bookings.rows) {
      const each = perPersonPrice(bk, people);
      if (each === null) continue;
      const c = bookingCategory(bk.kind);
      out[c] = (out[c] ?? 0) + each * people;
    }
    return out;
  }, [api.bookings.rows, people]);
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, plan[c] ? String(plan[c]) : ""])));
  const anyFromBookings = Object.keys(fromBookings).length > 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        api.updateTrip({ budget_plan: cleanPlan(Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.replace(/[,\s฿]/g, "")]))) });
        onDone();
      }}
      className="flex flex-col gap-3"
    >
      <h2 className="text-lg font-semibold">{t("planTitle")}</h2>
      <p className="-mt-2 text-sm text-muted">{t("planHint")}</p>
      {EXPENSE_CATEGORIES.map((c) => (
        <label key={c} className="grid grid-cols-[1fr_9rem] items-center gap-3 text-sm">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_DOT[c] }} />
            {t(`cat.${c}`)}
            {fromBookings[c] ? <span className="text-xs text-muted">· {t("bookingsSay", { amount: money(fromBookings[c]!) })}</span> : null}
          </span>
          <input inputMode="decimal" value={text[c]} onChange={(e) => setText((x) => ({ ...x, [c]: e.target.value }))} placeholder="฿" className={`${field} text-right`} />
        </label>
      ))}
      <div className="flex items-center gap-2 pt-1">
        {anyFromBookings && (
          <button
            type="button"
            onClick={() => setText((x) => ({ ...x, ...Object.fromEntries(Object.entries(fromBookings).filter(([k]) => !x[k]).map(([k, v]) => [k, String(Math.round(v!))])) }))}
            className={ghostBtn}
          >
            {t("useBookings")}
          </button>
        )}
        <button type="submit" className={`${primaryBtn} ml-auto`}>
          {tt("save")}
        </button>
      </div>
    </form>
  );
}

function defaultDate(dates: DateKey[], today: DateKey | null): DateKey {
  if (today && dates.includes(today)) return today;
  return dates[0] ?? today ?? new Date().toISOString().slice(0, 10);
}

function Expenses({ budget }: { budget: BudgetApi }) {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const today = useToday();
  const nameOf = useNames();
  const members = api.members;
  const dates = tripDates(api.trip!);
  const [who, setWho] = useState<string>("all");
  const [editing, setEditing] = useState<TripExpense | null>(null);
  const slips = useSignedUrls(
    api.supabase,
    budget.expenses.map((e) => e.slip_path).filter((p): p is string => Boolean(p)),
  );
  const slipUrl = (p: string | null) => (p ? (slips.urls.get(p) ?? api.photos.get(p)) : undefined);

  const blank = (): TripExpense => ({
    id: crypto.randomUUID(),
    trip_id: api.id,
    title: "",
    amount: 0,
    category: "food",
    date: defaultDate(dates, today),
    paid_by: budget.myMember?.id ?? members[0]?.id ?? "",
    split_mode: "equal",
    slip_path: null,
  });
  // The quick-add form keeps its own state; a new key gives it a fresh blank.
  const [quickKey] = useState(() => crypto.randomUUID());

  const sharesOf = (id: string) => budget.shares.filter((s) => s.expense_id === id);
  const list = budget.expenses
    .filter((e) => who === "all" || e.paid_by === who || sharesOf(e.id).some((s) => s.member_id === who && s.amount > 0))
    .sort((a, b) => b.date.localeCompare(a.date));

  const save = async (e: TripExpense, split: { member_id: string; amount: number }[], toMoney: boolean, slip: File | null, clearSlip: boolean) => {
    let slip_path = clearSlip ? null : e.slip_path;
    if (slip) {
      const p = await api.uploadPhoto(slip);
      if (!p) return false;
      slip_path = p;
    }
    const before = budget.expenses.find((x) => x.id === e.id)?.slip_path;
    const ok = await budget.saveExpense({ ...e, slip_path }, split, toMoney);
    if (ok && before && before !== slip_path) api.removePhoto(before);
    return ok;
  };

  const describe = (e: TripExpense) => {
    const s = sharesOf(e.id).filter((x) => x.amount > 0);
    if (e.split_mode === "equal") return t("splitEqual", { n: s.length });
    if (e.split_mode === "amount") return t("splitByAmount");
    return s.map((x) => nameOf(x.member_id)).join(", ");
  };

  return (
    <section className={`${card} flex flex-col p-5`}>
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">{t("expenses")}</h2>
        <span className="text-xs text-muted">{t("items", { count: budget.expenses.length })}</span>
        <select aria-label={t("filterPeople")} value={who} onChange={(e) => setWho(e.target.value)} className={`${field} ml-auto h-9 rounded-full py-1`}>
          <option value="all">{t("allPeople")}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {nameOf(m.id)}
            </option>
          ))}
        </select>
      </div>

      {api.canEdit && members.length > 0 && (
        <div className="mt-3 rounded-xl bg-paper p-3">
          <ExpenseForm
            key={quickKey}
            compact
            initial={draftFor(blank(), members, [])}
            members={members}
            dates={dates}
            me={budget.myMember}
            inMoney={false}
            onSave={save}
          />
        </div>
      )}

      {list.length === 0 ? (
        <p className="pt-4 text-sm text-muted">{budget.expenses.length ? t("noneForPerson") : t("empty")}</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {list.map((e) => (
            <li key={e.id} className="border-b border-line last:border-0">
              <button
                type="button"
                onClick={() => setEditing(e)}
                className="grid w-full grid-cols-[3.2rem_1fr_auto] items-center gap-3 py-2.5 text-left sm:grid-cols-[3.2rem_1fr_auto_auto]"
              >
                <span className="text-xs text-muted">{formatDate(e.date, { month: "short", day: "numeric" })}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-medium">{e.title}</span>
                    {e.booking_id && <span className="shrink-0 rounded-full bg-amber/20 px-1.5 text-[10px] font-semibold text-ink-soft">{t("fromBooking")}</span>}
                  </span>
                  <span className="flex items-center gap-1.5 truncate text-xs text-muted">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: CATEGORY_DOT[e.category] }} />
                    {t(`cat.${e.category}`)} · {describe(e)}
                    {budget.inMoney.has(e.id) && <span className="rounded-full bg-sage-tint px-1.5 text-[10px] font-semibold text-ink-soft">{t("inMoney")}</span>}
                    {e.slip_path && <span aria-label={t("slip")}>· 🧾</span>}
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 text-xs text-muted sm:flex">
                  <Avatar member={members[memberIndex(members, e.paid_by)]} index={memberIndex(members, e.paid_by)} size={22} />
                  {t("paid")}
                </span>
                <span className="text-right font-semibold">{money(e.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">{t("footer")}</p>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} label={t("editExpense")}>
        {editing && (
          <>
            <h2 className="mb-4 text-lg font-semibold">{api.canEdit ? t("editExpense") : editing.title}</h2>
            {editing.booking_id && <p className="-mt-2 mb-3 rounded-xl bg-amber/15 px-3 py-2 text-xs text-ink-soft">{t("fromBookingHint")}</p>}
            {api.canEdit ? (
              <ExpenseForm
                key={editing.id}
                initial={draftFor(editing, members, sharesOf(editing.id))}
                members={members}
                dates={dates}
                me={budget.myMember}
                inMoney={budget.inMoney.has(editing.id)}
                slipUrl={slipUrl(editing.slip_path)}
                onSave={async (...args) => {
                  const ok = await save(...args);
                  if (ok) setEditing(null);
                  return ok;
                }}
                onDelete={() => {
                  budget.removeExpense(editing);
                  setEditing(null);
                }}
              />
            ) : (
              <ExpenseDetails expense={editing} budget={budget} slipUrl={slipUrl(editing.slip_path)} />
            )}
          </>
        )}
      </Modal>
    </section>
  );
}

/** Read-only view for people who can't edit; they can still put their share in Money. */
function ExpenseDetails({ expense, budget, slipUrl }: { expense: TripExpense; budget: BudgetApi; slipUrl?: string }) {
  const t = useTranslations("Trips.budget");
  const nameOf = useNames();
  const shares = budget.shares.filter((s) => s.expense_id === expense.id && s.amount > 0);
  const mine = budget.myMember ? (shares.find((s) => s.member_id === budget.myMember!.id)?.amount ?? 0) : 0;
  const slip = slipUrl;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        {money(expense.amount)} · {t(`cat.${expense.category}`)} · {formatDate(expense.date, { month: "short", day: "numeric" })}
      </p>
      <p className="text-muted">{t("paidByName", { name: nameOf(expense.paid_by) })}</p>
      <ul className="flex flex-col rounded-xl border border-line">
        {shares.map((s) => (
          <li key={s.member_id} className="flex justify-between border-b border-line px-3 py-2 last:border-0">
            <span>{nameOf(s.member_id)}</span>
            <span className="font-medium">{money(s.amount)}</span>
          </li>
        ))}
      </ul>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {slip && <img src={slip} alt={t("slip")} className="max-h-64 rounded-lg object-contain" />}
      {mine > 0 && (
        <label className="flex items-center gap-2 text-ink-soft">
          <input
            type="checkbox"
            checked={budget.inMoney.has(expense.id)}
            onChange={(e) => budget.setMyMoney(expense, mine, e.target.checked)}
            className="h-4 w-4 accent-[var(--sage)]"
          />
          {t("addMyShareAmount", { amount: money(mine) })}
        </label>
      )}
    </div>
  );
}

function SettleUp({ budget, bal }: { budget: BudgetApi; bal: Map<string, number> }) {
  const t = useTranslations("Trips.budget");
  const api = useTrip();
  const nameOf = useNames();
  const members = api.members;
  const transfers = settleUp(bal);
  const [copied, setCopied] = useState(false);
  const paid = [...budget.settlements].reverse();

  const summary = () => {
    const lines = [`${api.trip!.name} · ${t("settleUp")}`];
    if (!transfers.length) lines.push(t("allSquare"));
    for (const x of transfers) lines.push(`${nameOf(x.from)} → ${nameOf(x.to)}: ${money(x.amount)}`);
    return lines.join("\n");
  };
  const shareSummary = async () => {
    const text = summary();
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      /* closed the share sheet: fall back to copying */
    }
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const Pair = ({ from, to }: { from: string; to: string }) => (
    <span className="flex min-w-0 items-center gap-1.5">
      <Avatar member={members[memberIndex(members, from)]} index={memberIndex(members, from)} size={24} />
      <span className="text-muted">→</span>
      <Avatar member={members[memberIndex(members, to)]} index={memberIndex(members, to)} size={24} />
      <span className="sr-only">
        {nameOf(from)} → {nameOf(to)}
      </span>
    </span>
  );

  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("settleUp")}</h2>
        <span className="text-xs text-muted">{t("transfers", { count: transfers.length })}</span>
      </div>
      {transfers.length === 0 ? (
        <p className="pt-3 text-sm text-muted">{budget.expenses.length ? t("allSquare") : t("nothingYet")}</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {transfers.map((x) => (
            <li key={`${x.from}-${x.to}`} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
              <Pair from={x.from} to={x.to} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{money(x.amount)}</span>
                <span className="truncate text-xs text-muted">
                  {nameOf(x.from)} → {nameOf(x.to)}
                </span>
              </span>
              {api.canEdit && (
                <button type="button" onClick={() => budget.addSettlement(x.from, x.to, x.amount)} className={`${ghostBtn} h-8 px-3`}>
                  {t("markPaid")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {paid.length > 0 && (
        <>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t("paidSoFar")}</h3>
          <ul className="mt-1 flex flex-col">
            {paid.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                <Pair from={s.from_member} to={s.to_member} />
                <span className="flex-1">{money(s.amount)}</span>
                <span className="rounded-full bg-sage-tint px-2 py-0.5 text-xs font-semibold text-ink-soft">✓ {t("paidBadge")}</span>
                {api.canEdit && (
                  <button type="button" aria-label={t("undoPaid")} title={t("undoPaid")} onClick={() => budget.removeSettlement(s.id)} className="h-7 w-7 rounded-full text-muted hover:text-clay">
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {budget.expenses.length > 0 && (
        <button type="button" onClick={shareSummary} className={`${ghostBtn} mt-4 w-full justify-center`}>
          {copied ? t("copiedSummary") : t("shareSummary")}
        </button>
      )}
    </section>
  );
}
