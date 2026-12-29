import { addDays, formatDate, fromKey, toKey, type DateKey } from "./dates";
import { ROUTINE_COLORS, routineBg, type RoutineColor } from "./selfcare";

export type MoneyKind = "expense" | "income";

export type MoneyCategory = {
  id: string;
  kind: MoneyKind;
  name: string;
  color: string | null;
  monthly_budget: number | null;
  sort_order: number;
  archived_at: string | null;
};

export type MoneyEntry = {
  id: string;
  date: DateKey;
  kind: MoneyKind;
  amount: number;
  category_id: string | null;
  note: string | null;
  bill_id: string | null;
  /** money put towards a savings goal */
  goal_id?: string | null;
  /** the credit card it was paid with; empty = own money */
  card_id?: string | null;
  /** the wallet it came out of or went into; empty = none picked */
  wallet_id?: string | null;
};

/** A wallet, a card, or neither. */
export type PaidWith = { wallet_id: string | null; card_id: string | null };

/** Own money in one place: a bank account, cash, … */
export type MoneyWallet = {
  id: string;
  name: string;
  color: string | null;
  opening_balance: number;
  sort_order: number;
  archived_at: string | null;
};

export type MoneyCard = {
  id: string;
  name: string;
  color: string | null;
  credit_limit: number | null;
  /** already owed when the card was added */
  opening_owed: number;
  sort_order: number;
  archived_at: string | null;
};

/** from_card: card → own money. to_card: paying the card. between: wallet → wallet. */
export type TransferDirection = "from_card" | "to_card" | "between";

export type MoneyTransfer = {
  id: string;
  /** empty only for "between" */
  card_id: string | null;
  /** the own-money side, or where a "between" starts */
  wallet_id: string | null;
  /** where a "between" ends */
  to_wallet_id: string | null;
  date: DateKey;
  direction: TransferDirection;
  amount: number;
  note: string | null;
};

export type MoneyBill = {
  id: string;
  name: string;
  amount: number;
  category_id: string | null;
  due_day: number;
  active: boolean;
  wallet_id: string | null;
  card_id: string | null;
};

export type MoneySettings = { monthStartDay?: number; monthlyBudget?: number | null };

export const CATEGORY_COLUMNS = "id, kind, name, color, monthly_budget, sort_order, archived_at";
export const ENTRY_COLUMNS = "id, date, kind, amount, category_id, note, bill_id, goal_id, card_id, wallet_id";
export const WALLET_COLUMNS = "id, name, color, opening_balance, sort_order, archived_at";
export const CARD_COLUMNS = "id, name, color, credit_limit, opening_owed, sort_order, archived_at";
export const TRANSFER_COLUMNS = "id, card_id, wallet_id, to_wallet_id, date, direction, amount, note";
export const BILL_COLUMNS = "id, name, amount, category_id, due_day, active, wallet_id, card_id";

export const MONEY_COLORS = ROUTINE_COLORS;
export const moneyBg = routineBg;
export const categoryColor = (c: Pick<MoneyCategory, "color"> | undefined): RoutineColor =>
  (ROUTINE_COLORS as readonly string[]).includes(c?.color ?? "") ? (c!.color as RoutineColor) : "sage";

/** Starter categories, made the first time someone opens Money. */
export const DEFAULT_CATEGORIES: { kind: MoneyKind; name: string; color: RoutineColor }[] = [
  { kind: "expense", name: "Food & drinks", color: "clay" },
  { kind: "expense", name: "Groceries", color: "sage" },
  { kind: "expense", name: "Transport", color: "amber" },
  { kind: "expense", name: "Home & bills", color: "blue" },
  { kind: "expense", name: "Shopping", color: "rose" },
  { kind: "expense", name: "Health", color: "lilac" },
  { kind: "expense", name: "Other", color: "sage" },
  { kind: "income", name: "Salary", color: "sage" },
  { kind: "income", name: "Side income", color: "blue" },
  { kind: "income", name: "Other income", color: "amber" },
];

/** Numbers from Postgres `numeric` arrive as strings. */
export const toNumber = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));

export function normalizeEntry(e: MoneyEntry): MoneyEntry {
  return { ...e, amount: toNumber(e.amount) };
}
export function normalizeBill(b: MoneyBill): MoneyBill {
  return { ...b, amount: toNumber(b.amount) };
}
export function normalizeCategory(c: MoneyCategory): MoneyCategory {
  return { ...c, monthly_budget: c.monthly_budget === null ? null : toNumber(c.monthly_budget) };
}

export function normalizeCard(c: MoneyCard): MoneyCard {
  return { ...c, credit_limit: c.credit_limit === null ? null : toNumber(c.credit_limit), opening_owed: toNumber(c.opening_owed) };
}
export function normalizeWallet(w: MoneyWallet): MoneyWallet {
  return { ...w, opening_balance: toNumber(w.opening_balance) };
}
export function normalizeTransfer(t: MoneyTransfer): MoneyTransfer {
  return { ...t, amount: toNumber(t.amount) };
}

const baht = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
/** 1234.5 → "฿1,234.5" */
export const formatBaht = (n: number) => `${n < 0 ? "-" : ""}฿${baht.format(Math.abs(n))}`;
/** 9850 → "9.9k" */
export const formatShort = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(Math.round(n)));

/** Parses what someone types as an amount: "1,250.50" → 1250.5. */
export function parseAmount(text: string): number | null {
  const n = Number(text.replace(/[,\s฿]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Like parseAmount, but zero, below zero and empty (0) are fine too. */
export function parseBalance(text: string): number | null {
  const n = Number(text.replace(/[,\s฿]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** The wallet new entries start on: the first one still in use. */
export const defaultWallet = (wallets: MoneyWallet[]) => wallets.find((w) => !w.archived_at)?.id ?? null;

const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

export type Period = { start: DateKey; end: DateKey };

export const clampStartDay = (d: number | undefined) => Math.min(28, Math.max(1, Math.round(d ?? 1)));

/** The money month that holds `day`, when months start on `startDay` (1–28). */
export function monthPeriod(day: DateKey, startDay = 1): Period {
  const s = clampStartDay(startDay);
  const d = fromKey(day);
  let y = d.getFullYear();
  let m = d.getMonth();
  if (d.getDate() < s) {
    m -= 1;
    if (m < 0) {
      m = 11;
      y -= 1;
    }
  }
  const start = toKey(new Date(y, m, s));
  const end = addDays(toKey(new Date(y, m + 1, s)), -1);
  return { start, end };
}

/** The same kind of period `n` months later. */
export function shiftMonth(period: Period, n: number, startDay = 1): Period {
  const d = fromKey(period.start);
  return monthPeriod(toKey(new Date(d.getFullYear(), d.getMonth() + n, clampStartDay(startDay))), startDay);
}

export function periodLabel(p: Period, startDay = 1) {
  if (clampStartDay(startDay) === 1 && p.start.slice(8) === "01") {
    return formatDate(p.start, { month: "long", year: "numeric" });
  }
  const sameYear = p.start.slice(0, 4) === p.end.slice(0, 4);
  return `${formatDate(p.start, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) })} – ${formatDate(
    p.end,
    { month: "short", day: "numeric", year: "numeric" },
  )}`;
}

export const inPeriod = (date: DateKey, p: Period) => date >= p.start && date <= p.end;

/**
 * `spent` is everything, `onCard` the part paid by credit card. `left` is own money:
 * card spending only leaves it when the card is paid, and money moved from a card adds to it.
 */
export function totals(entries: MoneyEntry[], transfers: MoneyTransfer[] = []) {
  let income = 0;
  let spent = 0;
  let onCard = 0;
  let fromCard = 0;
  let toCard = 0;
  for (const e of entries) {
    if (e.kind === "income") income += e.amount;
    else {
      spent += e.amount;
      if (e.card_id) onCard += e.amount;
    }
  }
  for (const t of transfers) {
    if (t.direction === "from_card") fromCard += t.amount;
    else if (t.direction === "to_card") toCard += t.amount;
  }
  return { income, spent, onCard, fromCard, toCard, left: income - (spent - onCard) + fromCard - toCard };
}

/** Spending per category id ("" for none, "goal" for money saved to goals). */
export function spentByCategory(entries: MoneyEntry[]) {
  const map = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "expense") continue;
    const k = e.category_id ?? (e.goal_id ? "goal" : "");
    map.set(k, (map.get(k) ?? 0) + e.amount);
  }
  return map;
}

/** Bars for the chart: 7-day chunks of a month, or single days of a week. */
export function buckets(entries: MoneyEntry[], p: Period, by: "week" | "day") {
  const out: { start: DateKey; end: DateKey; spent: number }[] = [];
  const step = by === "week" ? 7 : 1;
  for (let s = p.start; s <= p.end; s = addDays(s, step)) {
    const e = addDays(s, step - 1);
    out.push({ start: s, end: e > p.end ? p.end : e, spent: 0 });
  }
  for (const en of entries) {
    if (en.kind !== "expense") continue;
    const b = out.find((x) => en.date >= x.start && en.date <= x.end);
    if (b) b.spent += en.amount;
  }
  return out;
}

/** The day a bill falls due inside a period, or null if it doesn't. */
export function billDueIn(bill: Pick<MoneyBill, "due_day">, p: Period): DateKey | null {
  const s = fromKey(p.start);
  for (let i = 0; i < 2; i++) {
    const y = s.getFullYear();
    const m = s.getMonth() + i;
    const first = new Date(y, m, 1);
    const day = Math.min(bill.due_day, daysIn(first.getFullYear(), first.getMonth()));
    const key = toKey(new Date(first.getFullYear(), first.getMonth(), day));
    if (inPeriod(key, p)) return key;
  }
  return null;
}

export type BillStatus = { bill: MoneyBill; due: DateKey; paid: MoneyEntry | null };

/** Each active bill's due day in the period and whether it's paid. */
export function billsInPeriod(bills: MoneyBill[], entries: MoneyEntry[], p: Period): BillStatus[] {
  return bills
    .filter((b) => b.active)
    .map((bill) => {
      const due = billDueIn(bill, p);
      if (!due) return null;
      const paid = entries.find((e) => e.bill_id === bill.id && inPeriod(e.date, p)) ?? null;
      return { bill, due, paid };
    })
    .filter((x): x is BillStatus => x !== null)
    .sort((a, b) => (a.paid ? 1 : 0) - (b.paid ? 1 : 0) || a.due.localeCompare(b.due));
}

/** The category that moved most against the period before, for a short note. */
export function biggestChange(
  now: MoneyEntry[],
  before: MoneyEntry[],
  categories: MoneyCategory[],
): { name: string; pct: number } | null {
  const a = spentByCategory(now);
  const b = spentByCategory(before);
  let best: { name: string; pct: number } | null = null;
  for (const c of categories) {
    if (c.kind !== "expense") continue;
    const prev = b.get(c.id) ?? 0;
    if (prev < 500) continue; // too small to be worth a note
    const pct = Math.round(((a.get(c.id) ?? 0) - prev) / prev * 100);
    if (pct === 0) continue;
    if (!best || Math.abs(pct) > Math.abs(best.pct)) best = { name: c.name, pct };
  }
  return best;
}
