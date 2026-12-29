import { describe, expect, it } from "vitest";
import { billDueIn, billsInPeriod, biggestChange, buckets, monthPeriod, parseAmount, parseBalance, periodLabel, shiftMonth, totals, type MoneyEntry, type MoneyTransfer } from "./money";

const e = (p: Partial<MoneyEntry>): MoneyEntry => ({
  id: Math.random().toString(),
  date: "2026-12-10",
  kind: "expense",
  amount: 100,
  category_id: null,
  note: null,
  bill_id: null,
  ...p,
});

describe("money periods", () => {
  it("uses calendar months by default", () => {
    expect(monthPeriod("2026-12-17")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(periodLabel(monthPeriod("2026-12-17"))).toBe("December 2026");
  });
  it("starts on payday", () => {
    expect(monthPeriod("2026-12-17", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(monthPeriod("2026-12-25", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(monthPeriod("2027-01-03", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });
  it("moves month by month", () => {
    expect(shiftMonth(monthPeriod("2026-12-17"), -1)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(shiftMonth(monthPeriod("2026-12-17", 25), 1, 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });
});

describe("amounts", () => {
  it("parses typed amounts", () => {
    expect(parseAmount("1,250.50")).toBe(1250.5);
    expect(parseAmount("฿ 85")).toBe(85);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("parses balances", () => {
    expect(parseBalance("-1,250.50")).toBe(-1250.5);
    expect(parseBalance("")).toBe(0);
    expect(parseBalance("abc")).toBeNull();
  });
  it("adds up a period", () => {
    expect(totals([e({ amount: 100 }), e({ amount: 50 }), e({ kind: "income", amount: 1000 })])).toEqual({
      income: 1000,
      spent: 150,
      onCard: 0,
      fromCard: 0,
      toCard: 0,
      left: 850,
    });
  });
  it("keeps card spending out of own money until the card is paid", () => {
    const list = [e({ kind: "income", amount: 1000 }), e({ amount: 100 }), e({ amount: 300, card_id: "k" })];
    const t = (direction: MoneyTransfer["direction"], amount: number): MoneyTransfer => ({
      id: Math.random().toString(),
      card_id: "k",
      wallet_id: null,
      to_wallet_id: null,
      date: "2026-12-10",
      direction,
      amount,
      note: null,
    });
    expect(totals(list)).toMatchObject({ income: 1000, spent: 400, onCard: 300, left: 900 });
    expect(totals(list, [t("from_card", 500)])).toMatchObject({ income: 1000, spent: 400, fromCard: 500, left: 1400 });
    expect(totals(list, [t("from_card", 500), t("to_card", 800)])).toMatchObject({ spent: 400, toCard: 800, left: 600 });
    // Moving between wallets changes nothing overall.
    expect(totals(list, [{ ...t("between", 700), card_id: null, wallet_id: "a", to_wallet_id: "b" }])).toEqual(totals(list));
  });
  it("groups spending by week", () => {
    const b = buckets([e({ date: "2026-12-02", amount: 10 }), e({ date: "2026-12-30", amount: 5 })], monthPeriod("2026-12-01"), "week");
    expect(b.length).toBe(5);
    expect(b[0].spent).toBe(10);
    expect(b[4]).toEqual({ start: "2026-12-29", end: "2026-12-31", spent: 5 });
  });
});

describe("bills", () => {
  it("falls due on the last day of short months", () => {
    expect(billDueIn({ due_day: 31 }, monthPeriod("2027-02-10"))).toBe("2027-02-28");
  });
  it("finds the due day in a payday period", () => {
    expect(billDueIn({ due_day: 5 }, monthPeriod("2026-12-17", 25))).toBe("2026-12-05");
    expect(billDueIn({ due_day: 28 }, monthPeriod("2026-12-17", 25))).toBe("2026-11-28");
  });
  it("knows which bills are paid", () => {
    const bill = { id: "b1", name: "Rent", amount: 12000, category_id: null, due_day: 1, active: true, wallet_id: null, card_id: null };
    const p = monthPeriod("2026-12-17");
    expect(billsInPeriod([bill], [], p)[0].paid).toBeNull();
    expect(billsInPeriod([bill], [e({ bill_id: "b1", date: "2026-12-02" })], p)[0].paid).not.toBeNull();
    expect(billsInPeriod([bill], [e({ bill_id: "b1", date: "2026-11-02" })], p)[0].paid).toBeNull();
  });
});

describe("notes", () => {
  it("finds the biggest change against last month", () => {
    const cats = [{ id: "f", kind: "expense" as const, name: "Food", color: null, monthly_budget: null, sort_order: 0, archived_at: null }];
    expect(biggestChange([e({ category_id: "f", amount: 800 })], [e({ category_id: "f", amount: 1000 })], cats)).toEqual({ name: "Food", pct: -20 });
  });
});
