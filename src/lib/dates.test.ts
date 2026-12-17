import { describe, expect, it } from "vitest";
import { addDays, addMonths, formatTime, monthGrid, startOfWeek, toKey, weekDays } from "./dates";

describe("dates", () => {
  it("turns a Date into a local key", () => {
    expect(toKey(new Date(2026, 11, 7))).toBe("2026-12-07");
  });
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("moves to the first of another month", () => {
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
  });
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-12-17")).toBe("2026-12-14");
    expect(startOfWeek("2026-12-20")).toBe("2026-12-14"); // Sunday belongs to the week before
    expect(weekDays("2026-12-17")).toHaveLength(7);
  });
  it("builds a 6-week month grid starting on a Monday", () => {
    const grid = monthGrid("2026-12-17");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
  });
  it("formats 24-hour times as 12-hour", () => {
    expect(formatTime("14:30")).toBe("2:30 PM");
    expect(formatTime("00:05")).toBe("12:05 AM");
  });
});
