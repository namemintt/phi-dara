import { describe, expect, it } from "vitest";
import { goalProgress, monthsLeft, perMonth, type Goal, type GoalStep } from "./goals";

const goal = (p: Partial<Goal>): Goal => ({
  id: "g",
  title: "x",
  why: null,
  kind: "steps",
  target_value: null,
  unit: null,
  target_date: null,
  habit_id: null,
  project_id: null,
  pinned: false,
  done_at: null,
  sort_order: 0,
  ...p,
});
const step = (p: Partial<GoalStep>): GoalStep => ({ id: Math.random().toString(), goal_id: "g", title: "s", due_date: null, task_id: null, done_at: null, sort_order: 0, ...p });

describe("goal progress", () => {
  it("counts steps, trusting the linked task", () => {
    const steps = [step({ done_at: "x" }), step({ task_id: "t1" }), step({ task_id: "t2", done_at: "x" })];
    const p = goalProgress(goal({}), steps, [], [], new Map([["t1", true], ["t2", false]]));
    expect(p).toEqual({ current: 2, target: 3, ratio: 2 / 3 });
  });
  it("adds up savings and logs", () => {
    const e = (amount: number, kind: "expense" | "income" = "expense") => ({ id: "e", date: "2026-12-01", kind, amount, category_id: null, note: null, bill_id: null, goal_id: "g" });
    expect(goalProgress(goal({ kind: "money", target_value: 1000 }), [], [], [e(300), e(200), e(100, "income")]).current).toBe(400);
    expect(goalProgress(goal({ kind: "number", target_value: 12 }), [], [{ id: "l", goal_id: "g", date: "2026-12-01", value: 4, note: null }], []).ratio).toBeCloseTo(1 / 3);
  });
  it("works out the monthly amount", () => {
    expect(monthsLeft("2026-12-17", "2027-06-30")).toBe(7);
    const g = goal({ kind: "money", target_value: 50000, target_date: "2027-06-30" });
    expect(perMonth(g, { current: 32000, target: 50000, ratio: 0.64 }, "2026-12-17")).toBe(2572);
  });
});
