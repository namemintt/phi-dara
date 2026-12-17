import { describe, expect, it } from "vitest";
import { daysUntil } from "@/components/projects/dueLabel";
import { checkinKey, habitStreak, type Habit } from "./selfcare";

const water: Habit = { id: "w", name: "Water", target_per_day: 2, unit: null, sort_order: 0 };
const counts = (days: Record<string, number>) =>
  new Map(Object.entries(days).map(([d, n]) => [checkinKey("habit", "w", d), n]));

describe("habitStreak", () => {
  it("counts today when its target is met", () => {
    expect(habitStreak(water, counts({ "2026-12-17": 2, "2026-12-16": 3, "2026-12-15": 1 }), "2026-12-17")).toBe(2);
  });
  it("keeps yesterday's streak while today is still open", () => {
    expect(habitStreak(water, counts({ "2026-12-17": 1, "2026-12-16": 2, "2026-12-15": 2 }), "2026-12-17")).toBe(2);
  });
  it("is zero after a missed day", () => {
    expect(habitStreak(water, counts({ "2026-12-15": 2 }), "2026-12-17")).toBe(0);
  });
});

describe("daysUntil", () => {
  it("counts whole days, negative when late", () => {
    expect(daysUntil("2026-12-31", "2026-12-17")).toBe(14);
    expect(daysUntil("2026-12-16", "2026-12-17")).toBe(-1);
  });
});
