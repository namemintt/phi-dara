import { describe, expect, it } from "vitest";
import { balances, bookingShares, byCategory, cleanPlan, planTotal, settleUp, sharesAddUp, splitEqually } from "./tripBudget";

describe("splitEqually", () => {
  it("adds up exactly, leftover satang to the first people", () => {
    const s = splitEqually(100, ["a", "b", "c"]);
    expect(s.map((x) => x.amount)).toEqual([33.34, 33.33, 33.33]);
    expect(sharesAddUp(100, s)).toBe(true);
  });
  it("handles no one", () => expect(splitEqually(50, [])).toEqual([]));
});

describe("balances + settleUp", () => {
  const ids = ["y", "m", "b", "p"];
  // the wireframe example: Y paid flights + teamLab, B hotel, M ryokan, P shinkansen
  const expenses = [
    { id: "1", amount: 73600, paid_by: "y" },
    { id: "2", amount: 19200, paid_by: "b" },
    { id: "3", amount: 25600, paid_by: "m" },
    { id: "4", amount: 4900, paid_by: "p" },
    { id: "5", amount: 1500, paid_by: "y" },
  ];
  const shares = [
    ...["1", "2", "3", "4"].flatMap((e) => splitEqually(expenses.find((x) => x.id === e)!.amount, ids).map((s) => ({ ...s, expense_id: e }))),
    ...splitEqually(1500, ["y", "m", "p"]).map((s) => ({ ...s, expense_id: "5" })),
  ];
  it("always totals 0", () => {
    const b = balances(ids, expenses, shares, []);
    expect([...b.values()].reduce((s, v) => s + v, 0)).toBeCloseTo(0, 6);
    expect(b.get("y")).toBe(43775);
    expect(b.get("p")).toBe(-26425);
  });
  it("settles in at most n-1 transfers and zeroes everyone", () => {
    const b = balances(ids, expenses, shares, []);
    const t = settleUp(b);
    expect(t.length).toBeLessThanOrEqual(3);
    const after = balances(ids, expenses, shares, t.map((x) => ({ from_member: x.from, to_member: x.to, amount: x.amount })));
    for (const v of after.values()) expect(v).toBe(0);
  });
  it("a paid settlement shrinks what's left", () => {
    const b = balances(ids, expenses, shares, [{ from_member: "b", to_member: "y", amount: 11625 }]);
    expect(b.get("b")).toBe(0);
    expect(settleUp(b)).toHaveLength(2);
  });
  it("ignores shares of expenses that are gone", () => {
    const b = balances(["a", "b"], [], [{ expense_id: "x", member_id: "a", amount: 10 }], []);
    expect(b.get("a")).toBe(0);
  });
});

describe("plan + categories", () => {
  it("cleans and totals a plan", () => {
    const p = cleanPlan({ flights: "75000", food: -3, nope: 9, stays: 45000.555 });
    expect(p).toEqual({ flights: 75000, stays: 45000.56 });
    expect(planTotal(p)).toBe(120000.56);
  });
  it("sums by category", () => {
    const c = byCategory([{ category: "food", amount: 0.1 }, { category: "food", amount: 0.2 }]);
    expect(c.food).toBe(0.3);
    expect(c.flights).toBe(0);
  });
});

describe("bookingShares", () => {
  const base = { paidBy: "a", people: ["a", "b", "c"], typed: {} };
  it("splits a total evenly, to the satang", () => {
    const r = bookingShares(2335, { ...base, how: "equal" });
    expect(r.total).toBe(2335);
    expect(r.shares.map((s) => s.amount)).toEqual([778.34, 778.33, 778.33]);
    expect(r.ok).toBe(true);
  });
  it("counts a per-person price once per person", () => {
    const r = bookingShares(8900, { ...base, how: "perPerson" });
    expect(r.total).toBe(26700);
    expect(r.shares.every((s) => s.amount === 8900)).toBe(true);
  });
  it("checks typed amounts add up", () => {
    expect(bookingShares(100, { ...base, how: "amount", typed: { a: 50, b: 30, c: 20 } }).ok).toBe(true);
    expect(bookingShares(100, { ...base, how: "amount", typed: { a: 50, b: 30 } }).ok).toBe(false);
    expect(bookingShares(100, { ...base, people: [], how: "equal" }).ok).toBe(false);
  });
});
