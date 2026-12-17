import { describe, expect, it } from "vitest";
import { addMinutesLocal, eventForTask } from "./push";

const base = { id: "t1", title: "Pay bill", date: "2026-12-17", time: null, done_at: null };

describe("push", () => {
  it("adds minutes and rolls over midnight", () => {
    expect(addMinutesLocal("2026-12-17", "10:30", 60)).toBe("2026-12-17T11:30:00");
    expect(addMinutesLocal("2026-12-31", "23:30", 60)).toBe("2027-01-01T00:30:00");
  });
  it("makes an all-day event for an untimed task", () => {
    const e = eventForTask(base, "Asia/Bangkok");
    expect(e.start).toEqual({ date: "2026-12-17" });
    expect(e.end).toEqual({ date: "2026-12-18" });
  });
  it("makes a one-hour event in the person's time zone, ticked when done", () => {
    const e = eventForTask({ ...base, time: "14:00:00", done_at: "x" }, "Asia/Bangkok");
    expect(e.start).toEqual({ dateTime: "2026-12-17T14:00:00", timeZone: "Asia/Bangkok" });
    expect(e.end).toEqual({ dateTime: "2026-12-17T15:00:00", timeZone: "Asia/Bangkok" });
    expect(e.summary).toBe("✓ Pay bill");
  });
});
