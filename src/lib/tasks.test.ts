import { describe, expect, it } from "vitest";
import { isOverdue, sortOrderFor, sortTasks, type Task } from "./tasks";

const task = (p: Partial<Task>): Task => ({
  id: Math.random().toString(36),
  title: "t",
  date: "2026-12-17",
  time: null,
  priority: "none",
  done_at: null,
  sort_order: 0,
  project_id: null,
  ...p,
});

describe("tasks", () => {
  it("puts timed tasks first, by time", () => {
    const list = sortTasks([task({ sort_order: 1 }), task({ time: "15:00" }), task({ time: "09:00" })]);
    expect(list.map((t) => t.time)).toEqual(["09:00", "15:00", null]);
  });
  it("places a new task after the last one of the same or higher priority", () => {
    const day = [task({ priority: "high", sort_order: 1 }), task({ priority: "low", sort_order: 2 })];
    expect(sortOrderFor("medium", day)).toBe(1.5);
    expect(sortOrderFor("none", day)).toBe(3);
    expect(sortOrderFor("high", [task({ priority: "low", sort_order: 5 })])).toBe(4);
    expect(sortOrderFor("high", [])).toBe(0);
  });
  it("only calls undone, dated, past tasks overdue", () => {
    expect(isOverdue(task({ date: "2026-12-16" }), "2026-12-17")).toBe(true);
    expect(isOverdue(task({ date: "2026-12-16", done_at: "x" }), "2026-12-17")).toBe(false);
    expect(isOverdue(task({ date: null, project_id: "p" }), "2026-12-17")).toBe(false);
  });
});
