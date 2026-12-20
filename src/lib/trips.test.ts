import { describe, expect, it } from "vitest";
import {
  parseCost,
  bookingsTotal,
  cleanUrl,
  mapsRoute,
  nightsWithoutStay,
  sortTrips,
  stopsOn,
  tripDates,
  tripLength,
  tripPhase,
  type TripBooking,
  type TripStop,
} from "./trips";

const booking = (b: Partial<TripBooking>): TripBooking => ({
  id: "b",
  trip_id: "t",
  kind: "stay",
  title: "Hotel",
  details: null,
  start_date: null,
  end_date: null,
  start_time: null,
  end_time: null,
  price: null,
  per_person: false,
  ref: null,
  status: "booked",
  link: null,
  sort_order: 0,
  ...b,
});

const stop = (s: Partial<TripStop>): TripStop => ({
  id: "s",
  trip_id: "t",
  date: "2027-03-14",
  time: null,
  title: "Place",
  note: null,
  cost: null,
  booked: false,
  photo_path: null,
  transport: null,
  sort_order: 0,
  ...s,
});

describe("trip length", () => {
  it("counts days and nights", () => {
    expect(tripLength("2027-03-12", "2027-03-17")).toEqual({ days: 6, nights: 5 });
    expect(tripLength("2027-01-23", "2027-01-25")).toEqual({ days: 3, nights: 2 });
    expect(tripLength("2027-01-23", "2027-01-23")).toEqual({ days: 1, nights: 0 });
  });
  it("has none without dates or with dates backwards", () => {
    expect(tripLength(null, null)).toBeNull();
    expect(tripLength("2027-01-25", "2027-01-23")).toBeNull();
  });
  it("crosses months", () => {
    expect(tripDates({ start_date: "2027-02-27", end_date: "2027-03-02" })).toEqual([
      "2027-02-27",
      "2027-02-28",
      "2027-03-01",
      "2027-03-02",
    ]);
  });
});

describe("phases and order", () => {
  const today = "2027-01-10";
  it("tells where a trip is", () => {
    expect(tripPhase({ start_date: null, end_date: null }, today)).toBe("wishlist");
    expect(tripPhase({ start_date: "2027-01-12", end_date: "2027-01-14" }, today)).toBe("upcoming");
    expect(tripPhase({ start_date: "2027-01-09", end_date: "2027-01-10" }, today)).toBe("now");
    expect(tripPhase({ start_date: "2026-10-02", end_date: "2026-10-07" }, today)).toBe("past");
  });
  it("puts the next trip first", () => {
    const list = sortTrips(
      [
        { name: "Seoul", start_date: "2026-10-02", end_date: "2026-10-07" },
        { name: "Krabi", start_date: null, end_date: null },
        { name: "Tokyo", start_date: "2027-03-12", end_date: "2027-03-17" },
        { name: "Chiang Mai", start_date: "2027-01-23", end_date: "2027-01-25" },
      ],
      today,
    ).map((t) => t.name);
    expect(list).toEqual(["Chiang Mai", "Tokyo", "Krabi", "Seoul"]);
  });
});

describe("itinerary", () => {
  it("orders a day's stops by time, untimed last", () => {
    const list = stopsOn(
      [
        stop({ id: "c", time: null, sort_order: 1 }),
        stop({ id: "b", time: "13:00" }),
        stop({ id: "a", time: "09:00" }),
        stop({ id: "d", time: null, sort_order: 0 }),
        stop({ id: "x", date: "2027-03-15", time: "08:00" }),
      ],
      "2027-03-14",
    ).map((s) => s.id);
    expect(list).toEqual(["a", "b", "d", "c"]);
  });
  it("links a route through the stops", () => {
    expect(mapsRoute([], "Tokyo")).toBeNull();
    expect(mapsRoute([{ title: "Meiji Jingu" }], "Tokyo")).toContain("query=Meiji%20Jingu%2C%20Tokyo");
    const url = mapsRoute([{ title: "A" }, { title: "B" }, { title: "C" }], null)!;
    expect(url).toContain("origin=A");
    expect(url).toContain("destination=C");
    expect(url).toContain("waypoints=B");
  });
});

describe("bookings", () => {
  const trip = { start_date: "2027-03-12", end_date: "2027-03-17" };
  it("finds nights with nowhere to sleep", () => {
    const stays = [
      booking({ start_date: "2027-03-12", end_date: "2027-03-15" }),
      booking({ start_date: "2027-03-16", end_date: "2027-03-17" }),
    ];
    expect(nightsWithoutStay(trip, stays)).toEqual(["2027-03-15"]);
    expect(nightsWithoutStay(trip, [booking({ start_date: "2027-03-12", end_date: "2027-03-17" })])).toEqual([]);
  });
  it("adds up per-person and group prices", () => {
    const list = [booking({ price: 9400, per_person: true }), booking({ price: 19200 }), booking({ price: null })];
    expect(bookingsTotal(list, 4)).toBe(9400 * 4 + 19200);
  });
});

describe("links", () => {
  it("adds the scheme and refuses other kinds", () => {
    expect(cleanUrl("drive.google.com/x")).toBe("https://drive.google.com/x");
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("https://www.agoda.com/x?" + "a".repeat(900))).not.toBeNull();
    expect(cleanUrl("https://x.com/" + "a".repeat(2100))).toBeNull();
    expect(cleanUrl("  ")).toBeNull();
  });
});

describe("parseCost", () => {
  it("allows free (0) and commas, rejects junk and negatives", () => {
    expect(parseCost("0")).toBe(0);
    expect(parseCost("1,250.5")).toBe(1250.5);
    expect(parseCost("-3")).toBeNull();
    expect(parseCost("abc")).toBeNull();
    expect(parseCost("  ")).toBeNull();
  });
});
