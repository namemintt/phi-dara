import { describe, expect, it } from "vitest";
import { eventsByDay, type GoogleEvent } from "./events";

const ev = (p: Partial<GoogleEvent>): GoogleEvent => ({
  id: "1", title: "E", start: "", end: "", allDay: false, link: null, calendar: "primary", ...p,
});

describe("eventsByDay (Bangkok time)", () => {
  it("places a timed event on its local day with local times", () => {
    const m = eventsByDay([ev({ start: "2026-12-17T03:00:00Z", end: "2026-12-17T04:30:00Z" })]);
    expect(m.get("2026-12-17")?.[0]).toMatchObject({ time: "10:00", endTime: "11:30" });
  });
  it("spreads an all-day event over each day, end date excluded", () => {
    const m = eventsByDay([ev({ allDay: true, start: "2026-12-24", end: "2026-12-26" })]);
    expect([...m.keys()]).toEqual(["2026-12-24", "2026-12-25"]);
  });
  it("doesn't spill an event that ends at midnight into the next day", () => {
    const m = eventsByDay([ev({ start: "2026-12-17T22:00:00+07:00", end: "2026-12-18T00:00:00+07:00" })]);
    expect([...m.keys()]).toEqual(["2026-12-17"]);
  });
  it("sorts all-day first, then by time", () => {
    const m = eventsByDay([
      ev({ id: "b", title: "Late", start: "2026-12-17T15:00:00+07:00", end: "2026-12-17T16:00:00+07:00" }),
      ev({ id: "a", title: "Holiday", allDay: true, start: "2026-12-17", end: "2026-12-18" }),
    ]);
    expect(m.get("2026-12-17")?.map((d) => d.event.title)).toEqual(["Holiday", "Late"]);
  });
});
