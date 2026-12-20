import { addDays, fromKey, type DateKey } from "./dates";

export type TripRole = "owner" | "editor" | "viewer";
export type BookingKind = "flight" | "stay" | "transport" | "activity" | "other";

export type Trip = {
  id: string;
  owner_id: string;
  name: string;
  places: string[];
  start_date: DateKey | null;
  end_date: DateKey | null;
  cover_path: string | null;
  share_token: string;
  view_link_on: boolean;
  show_budget: boolean;
  /** Planned spend per budget category (Budget & split). Only loaded inside a trip. */
  budget_plan?: Record<string, number>;
};

export type TripMember = {
  id: string;
  trip_id: string;
  user_id: string | null;
  /** Null for someone added by name only (not on the app). */
  email: string | null;
  display_name: string | null;
  role: TripRole;
  color: string | null;
};

export type TripBooking = {
  id: string;
  trip_id: string;
  kind: BookingKind;
  title: string;
  details: string | null;
  start_date: DateKey | null;
  end_date: DateKey | null;
  start_time: string | null;
  end_time: string | null;
  price: number | null;
  per_person: boolean;
  ref: string | null;
  status: "booked" | "to_book";
  link: string | null;
  sort_order: number;
};

export type TripStop = {
  id: string;
  trip_id: string;
  date: DateKey;
  time: string | null;
  title: string;
  note: string | null;
  cost: number | null;
  booked: boolean;
  photo_path: string | null;
  transport: string | null;
  sort_order: number;
};

export type TripDay = { trip_id: string; date: DateKey; title: string | null; note: string | null };
export type TripLink = { id: string; trip_id: string; label: string; url: string; sort_order: number };
export type TripTodo = { id: string; trip_id: string; title: string; done: boolean; due_date: DateKey | null; sort_order: number };

export const TRIP_COLUMNS = "id, owner_id, name, places, start_date, end_date, cover_path, share_token, view_link_on, show_budget";
export const MEMBER_COLUMNS = "id, trip_id, user_id, email, display_name, role, color";
export const BOOKING_COLUMNS =
  "id, trip_id, kind, title, details, start_date, end_date, start_time, end_time, price, per_person, ref, status, link, sort_order";
export const STOP_COLUMNS = "id, trip_id, date, time, title, note, cost, booked, photo_path, transport, sort_order";
export const DAY_COLUMNS = "trip_id, date, title, note";
export const LINK_COLUMNS = "id, trip_id, label, url, sort_order";
export const TODO_COLUMNS = "id, trip_id, title, done, due_date, sort_order";

export const MEDIA_BUCKET = "trip-media";

/** Postgres numeric arrives as a string. */
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number(v));
export const normalizeBooking = (b: TripBooking): TripBooking => ({ ...b, price: num(b.price) });
export const normalizeStop = (s: TripStop): TripStop => ({ ...s, cost: num(s.cost) });
export const normalizeTrip = (t: Trip): Trip => ({ ...t, places: t.places ?? [] });

/** Whole days between two date keys (b − a). */
export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

/** Mar 12 → Mar 17 is 6 days, 5 nights. */
export function tripLength(start: DateKey | null, end: DateKey | null): { days: number; nights: number } | null {
  if (!start || !end || end < start) return null;
  const nights = daysBetween(start, end);
  return { days: nights + 1, nights };
}

/** Every date of the trip, first to last. */
export function tripDates(trip: Pick<Trip, "start_date" | "end_date">): DateKey[] {
  const len = tripLength(trip.start_date, trip.end_date);
  if (!len) return [];
  return Array.from({ length: len.days }, (_, i) => addDays(trip.start_date!, i));
}

export type TripPhase = "wishlist" | "upcoming" | "now" | "past";

export function tripPhase(trip: Pick<Trip, "start_date" | "end_date">, today: DateKey): TripPhase {
  if (!trip.start_date || !trip.end_date) return "wishlist";
  if (today < trip.start_date) return "upcoming";
  if (today > trip.end_date) return "past";
  return "now";
}

/** Upcoming and ongoing soonest first, then wishlist, past newest first. */
export function sortTrips<T extends Pick<Trip, "start_date" | "end_date" | "name">>(trips: T[], today: DateKey): T[] {
  const rank: Record<TripPhase, number> = { now: 0, upcoming: 1, wishlist: 2, past: 3 };
  return [...trips].sort((a, b) => {
    const pa = tripPhase(a, today);
    const pb = tripPhase(b, today);
    if (pa !== pb) return rank[pa] - rank[pb];
    if (pa === "past") return (b.start_date ?? "").localeCompare(a.start_date ?? "");
    if (pa === "wishlist") return a.name.localeCompare(b.name);
    return (a.start_date ?? "").localeCompare(b.start_date ?? "");
  });
}

/** Stops of one day: timed ones by time, untimed ones after, each in the order they were placed. */
export function stopsOn(stops: TripStop[], date: DateKey): TripStop[] {
  return stops
    .filter((s) => s.date === date)
    .sort((a, b) => {
      if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
      if (a.time && !b.time) return -1;
      if (!a.time && b.time) return 1;
      return a.sort_order - b.sort_order;
    });
}

/** Nights of the trip with no stay booked over them. */
export function nightsWithoutStay(trip: Pick<Trip, "start_date" | "end_date">, bookings: TripBooking[]): DateKey[] {
  const dates = tripDates(trip).slice(0, -1); // the last day has no night
  const stays = bookings.filter((b) => b.kind === "stay" && b.start_date && b.end_date);
  return dates.filter((d) => !stays.some((s) => d >= s.start_date! && d < s.end_date!));
}

/** What a booking costs one person, when the group size is known. */
export function perPersonPrice(b: Pick<TripBooking, "price" | "per_person">, people: number): number | null {
  if (b.price === null) return null;
  if (b.per_person) return b.price;
  return people > 0 ? b.price / people : b.price;
}

/** Sum of the whole trip's bookings for the group. */
export function bookingsTotal(bookings: TripBooking[], people: number): number {
  return bookings.reduce((sum, b) => sum + (b.price === null ? 0 : b.per_person ? b.price * Math.max(1, people) : b.price), 0);
}

/** A Google Maps directions link through the day's stops, in order. */
export function mapsRoute(stops: Pick<TripStop, "title">[], area: string | null): string | null {
  if (stops.length === 0) return null;
  const q = (s: string) => encodeURIComponent(area ? `${s}, ${area}` : s);
  if (stops.length === 1) return `https://www.google.com/maps/search/?api=1&query=${q(stops[0].title)}`;
  const mid = stops.slice(1, -1).map((s) => q(s.title)).join("%7C");
  return (
    `https://www.google.com/maps/dir/?api=1&travelmode=transit&origin=${q(stops[0].title)}` +
    `&destination=${q(stops[stops.length - 1].title)}` +
    (mid ? `&waypoints=${mid}` : "")
  );
}

/** Longest link we keep. Booking sites add long tracking codes, so this is generous. */
export const MAX_URL = 2000;

/** "https://drive.google.com/..." with or without the scheme typed. */
export function cleanUrl(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const out = u.toString();
    return out.length <= MAX_URL ? out : null;
  } catch {
    return null;
  }
}

/** Plain email check, enough to catch typos. */
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** First letter for an avatar. */
export function initial(m: Pick<TripMember, "display_name" | "email">): string {
  return (m.display_name?.trim() || m.email || "?").charAt(0).toUpperCase();
}

/** A member's name: the one they gave, else the start of their email. */
export function memberName(m: Pick<TripMember, "display_name" | "email">): string {
  return m.display_name?.trim() || m.email?.split("@")[0] || "?";
}

export const MEMBER_TINTS = ["#DCE6D8", "#F1E6C8", "#E8D5DC", "#DCD8EA", "#D9E2EC", "#D6E6E2"];
export const memberTint = (i: number) => MEMBER_TINTS[i % MEMBER_TINTS.length];

export const TIME_RE = /^[0-2][0-9]:[0-5][0-9]$/;

/** A typed price or cost. Unlike money entries, 0 is fine here ("free entry"). Null when it isn't a number ≥ 0. */
export function parseCost(text: string): number | null {
  const n = Number(text.replace(/[,\s฿]/g, ""));
  return text.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
