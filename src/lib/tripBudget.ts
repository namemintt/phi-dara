import type { DateKey } from "./dates";
import { toNumber } from "./money";

export const EXPENSE_CATEGORIES = ["flights", "stays", "transport", "activities", "food", "shopping", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type SplitMode = "equal" | "amount" | "some";

export type TripExpense = {
  id: string;
  trip_id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: DateKey;
  paid_by: string;
  split_mode: SplitMode;
  slip_path: string | null;
  /** Set when the expense comes from a booking's "Split with the trip". */
  booking_id?: string | null;
};
export type ExpenseShare = { expense_id: string; trip_id: string; member_id: string; amount: number };
export type Settlement = { id: string; trip_id: string; from_member: string; to_member: string; amount: number; created_at?: string };
export type BudgetPlan = Partial<Record<ExpenseCategory, number>>;

export const EXPENSE_COLUMNS = "id, trip_id, title, amount, category, date, paid_by, split_mode, slip_path, booking_id";
export const SHARE_COLUMNS = "expense_id, trip_id, member_id, amount";
export const SETTLEMENT_COLUMNS = "id, trip_id, from_member, to_member, amount, created_at";

export const normalizeExpense = (e: TripExpense): TripExpense => ({ ...e, amount: toNumber(e.amount) });
export const normalizeShare = (s: ExpenseShare): ExpenseShare => ({ ...s, amount: toNumber(s.amount) });
export const normalizeSettlement = (s: Settlement): Settlement => ({ ...s, amount: toNumber(s.amount) });

/** Money is worked out in satang so shares always add up exactly. */
const toCents = (n: number) => Math.round(n * 100);
const fromCents = (c: number) => c / 100;

/**
 * Splits `amount` evenly between `people`. Leftover satang go to the first
 * people in the list, so the shares add up to the amount exactly.
 */
export function splitEqually(amount: number, people: string[]): { member_id: string; amount: number }[] {
  if (!people.length) return [];
  const total = toCents(amount);
  const base = Math.floor(total / people.length);
  const extra = total - base * people.length;
  return people.map((member_id, i) => ({ member_id, amount: fromCents(base + (i < extra ? 1 : 0)) }));
}

/** True when typed shares add up to the amount (to the satang). */
export const sharesAddUp = (amount: number, shares: { amount: number }[]) =>
  toCents(amount) === shares.reduce((s, x) => s + toCents(x.amount), 0);

/**
 * Each person's balance: what they paid, minus their share, adjusted by
 * settle-up payments. Positive = others owe them. The total is always 0.
 */
export function balances(
  memberIds: string[],
  expenses: Pick<TripExpense, "id" | "amount" | "paid_by">[],
  shares: Pick<ExpenseShare, "member_id" | "amount" | "expense_id">[],
  settlements: Pick<Settlement, "from_member" | "to_member" | "amount">[],
): Map<string, number> {
  const c = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const add = (id: string, cents: number) => c.set(id, (c.get(id) ?? 0) + cents);
  const known = new Set(expenses.map((e) => e.id));
  for (const e of expenses) add(e.paid_by, toCents(e.amount));
  for (const s of shares) if (known.has(s.expense_id)) add(s.member_id, -toCents(s.amount));
  for (const s of settlements) {
    add(s.from_member, toCents(s.amount));
    add(s.to_member, -toCents(s.amount));
  }
  return new Map([...c].map(([id, cents]) => [id, fromCents(cents)]));
}

export type Transfer = { from: string; to: string; amount: number };

/**
 * Who pays whom to get everyone to 0: the person who owes most pays the
 * person owed most, again and again. At most (people − 1) transfers.
 */
export function settleUp(bal: Map<string, number>): Transfer[] {
  const owe = [...bal].filter(([, v]) => toCents(v) < 0).map(([id, v]) => ({ id, c: -toCents(v) }));
  const get = [...bal].filter(([, v]) => toCents(v) > 0).map(([id, v]) => ({ id, c: toCents(v) }));
  const out: Transfer[] = [];
  const byMost = (a: { c: number; id: string }, b: { c: number; id: string }) => b.c - a.c || a.id.localeCompare(b.id);
  while (owe.length && get.length) {
    owe.sort(byMost);
    get.sort(byMost);
    const a = owe[0];
    const b = get[0];
    const c = Math.min(a.c, b.c);
    out.push({ from: a.id, to: b.id, amount: fromCents(c) });
    a.c -= c;
    b.c -= c;
    if (!a.c) owe.shift();
    if (!b.c) get.shift();
  }
  return out;
}

/** Spent per category. */
export function byCategory(expenses: Pick<TripExpense, "category" | "amount">[]): Record<ExpenseCategory, number> {
  const out = Object.fromEntries(EXPENSE_CATEGORIES.map((k) => [k, 0])) as Record<ExpenseCategory, number>;
  for (const e of expenses) out[e.category] = fromCents(toCents(out[e.category]) + toCents(e.amount));
  return out;
}

export function planTotal(plan: BudgetPlan): number {
  return EXPENSE_CATEGORIES.reduce((s, k) => s + (Number(plan[k]) || 0), 0);
}

/** Only known categories with a positive number survive. */
export function cleanPlan(raw: unknown): BudgetPlan {
  const out: BudgetPlan = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of EXPENSE_CATEGORIES) {
    const v = Number((raw as Record<string, unknown>)[k]);
    if (Number.isFinite(v) && v > 0) out[k] = Math.round(v * 100) / 100;
  }
  return out;
}

/** A booking's kind, as a budget category. */
export const bookingCategory = (kind: string): ExpenseCategory =>
  kind === "flight" ? "flights" : kind === "stay" ? "stays" : kind === "transport" ? "transport" : kind === "activity" ? "activities" : "other";

export type BookingSplit = {
  paidBy: string;
  /** equal: one price shared; perPerson: everyone picked owes the price; amount: typed shares. */
  how: "equal" | "perPerson" | "amount";
  people: string[];
  typed: Record<string, number>;
};

/**
 * What a booking costs the trip and who owes what, for its linked expense.
 * Per-person prices count once for each person picked.
 */
export function bookingShares(
  price: number,
  split: BookingSplit,
): { total: number; shares: { member_id: string; amount: number }[]; ok: boolean } {
  const people = split.people;
  if (!people.length || price <= 0) return { total: 0, shares: [], ok: false };
  if (split.how === "perPerson") {
    const shares = people.map((member_id) => ({ member_id, amount: price }));
    return { total: fromCents(toCents(price) * people.length), shares, ok: true };
  }
  if (split.how === "amount") {
    const shares = people.map((member_id) => ({ member_id, amount: split.typed[member_id] ?? 0 }));
    return { total: price, shares, ok: sharesAddUp(price, shares) && shares.every((s) => s.amount >= 0) };
  }
  return { total: price, shares: splitEqually(price, people), ok: true };
}
