"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import {
  BOOKING_COLUMNS,
  DAY_COLUMNS,
  LINK_COLUMNS,
  MEDIA_BUCKET,
  MEMBER_COLUMNS,
  STOP_COLUMNS,
  TODO_COLUMNS,
  TRIP_COLUMNS,
  normalizeBooking,
  normalizeStop,
  normalizeTrip,
  type Trip,
  type TripBooking,
  type TripDay,
  type TripLink,
  type TripMember,
  type TripRole,
  type TripStop,
  type TripTodo,
} from "@/lib/trips";
import { uploadTripPhoto, useSignedUrls } from "./media";

/** Database messages people may actually hit, in plain words. */
export function friendlyError(message: string): string {
  if (/trip_(expense_shares|expenses|settlements)\w*_fkey/.test(message) && /trip_members/.test(message))
    return "This person is still on the trip's expenses or payments. Move or delete those in Budget & split first.";
  return message;
}

type Res = PromiseLike<{ error: { message: string } | null }>;
type Row = { id: string; trip_id: string };

/** One table of the trip, kept in memory and written through to Supabase. */
function useRows<T extends Row>(
  table: string,
  rows: T[],
  setRows: (fn: (list: T[]) => T[]) => void,
  check: (r: Res) => Promise<boolean>,
  supabase: ReturnType<typeof createClient> | null,
) {
  const save = useCallback(
    (row: T): Promise<boolean> => {
      setRows((list) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row]));
      if (!supabase) return Promise.resolve(false);
      // upsert covers both a new row and an edit.
      return check(supabase.from(table).upsert(row));
    },
    [table, setRows, supabase, check],
  );
  const patch = useCallback(
    (id: string, p: Partial<T>) => {
      setRows((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));
      if (supabase) check(supabase.from(table).update(p as never).eq("id", id));
    },
    [table, setRows, supabase, check],
  );
  const remove = useCallback(
    (id: string) => {
      setRows((list) => list.filter((x) => x.id !== id));
      if (supabase) check(supabase.from(table).delete().eq("id", id));
    },
    [table, setRows, supabase, check],
  );
  return { rows, save, patch, remove };
}

function useTripState(id: string) {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [bookings, setBookings] = useState<TripBooking[]>([]);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [days, setDays] = useState<TripDay[]>([]);
  const [links, setLinks] = useState<TripLink[]>([]);
  const [todos, setTodos] = useState<TripTodo[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const report = useCallback((message: string) => setError(friendlyError(message)), []);

  const check = useCallback(async (res: Res) => {
    const { error } = await res;
    if (error) {
      setError(friendlyError(error.message));
      setReloadKey((k) => k + 1);
      return false;
    }
    return true;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const [t, m, b, s, d, l, td] = await Promise.all([
        supabase.from("trips").select(`${TRIP_COLUMNS}, budget_plan`).eq("id", id).maybeSingle(),
        supabase.from("trip_members").select(MEMBER_COLUMNS).eq("trip_id", id).order("created_at"),
        supabase.from("trip_bookings").select(BOOKING_COLUMNS).eq("trip_id", id).order("start_date", { nullsFirst: false }),
        supabase.from("trip_stops").select(STOP_COLUMNS).eq("trip_id", id).order("date"),
        supabase.from("trip_days").select(DAY_COLUMNS).eq("trip_id", id),
        supabase.from("trip_links").select(LINK_COLUMNS).eq("trip_id", id).order("sort_order"),
        supabase.from("trip_todos").select(TODO_COLUMNS).eq("trip_id", id).order("sort_order"),
      ]);
      if (cancelled) return;
      const err = t.error ?? m.error ?? b.error ?? s.error ?? d.error ?? l.error ?? td.error;
      if (err) return setError(err.message);
      if (!t.data) return setState("missing");
      setMe(auth.user?.id ?? null);
      setTrip(normalizeTrip(t.data as Trip));
      setMembers((m.data ?? []) as TripMember[]);
      setBookings(((b.data ?? []) as TripBooking[]).map(normalizeBooking));
      setStops(((s.data ?? []) as TripStop[]).map(normalizeStop));
      setDays((d.data ?? []) as TripDay[]);
      setLinks((l.data ?? []) as TripLink[]);
      setTodos((td.data ?? []) as TripTodo[]);
      setState("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, id, reloadKey]);

  // Friends edit the same trip: pick up their changes when coming back to the tab.
  useEffect(() => {
    const onFocus = () => setReloadKey((k) => k + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const role: TripRole | null = members.find((m) => m.user_id === me)?.role ?? (trip && trip.owner_id === me ? "owner" : null);
  const canEdit = role === "owner" || role === "editor";

  const photoPaths = useMemo(
    () => [trip?.cover_path, ...stops.map((s) => s.photo_path)].filter((p): p is string => Boolean(p)),
    [trip?.cover_path, stops],
  );
  const photos = useSignedUrls(supabase, photoPaths);

  const updateTrip = useCallback(
    (p: Partial<Omit<Trip, "id" | "owner_id" | "share_token">>) => {
      setTrip((t) => (t ? { ...t, ...p } : t));
      if (supabase) check(supabase.from("trips").update(p).eq("id", id));
    },
    [supabase, check, id],
  );

  const deleteTrip = useCallback(async () => {
    if (!supabase || !trip) return false;
    const paths = photoPaths;
    const ok = await check(supabase.from("trips").delete().eq("id", id));
    if (ok && paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    return ok;
  }, [supabase, trip, id, check, photoPaths]);

  /** Stores a photo and returns its path, or null (with the error shown). */
  const uploadPhoto = useCallback(
    async (file: File, area?: "looks" | "board") => {
      if (!supabase) return null;
      const up = await uploadTripPhoto(supabase, id, file, area && me ? { area, userId: me } : undefined);
      if (!("path" in up) || !up.path) {
        setError(up.error ?? "Upload failed");
        return null;
      }
      photos.remember(up.path, up.preview!);
      return up.path;
    },
    [supabase, id, photos, me],
  );

  const removePhoto = useCallback(
    (path: string | null | undefined) => {
      if (supabase && path) supabase.storage.from(MEDIA_BUCKET).remove([path]);
    },
    [supabase],
  );

  const saveDay = useCallback(
    (date: string, p: Partial<Pick<TripDay, "title" | "note">>) => {
      const cur = days.find((d) => d.date === date);
      const row: TripDay = { trip_id: id, date, title: cur?.title ?? null, note: cur?.note ?? null, ...p };
      setDays((list) => [...list.filter((d) => d.date !== date), row]);
      if (supabase) check(supabase.from("trip_days").upsert(row));
    },
    [days, id, supabase, check],
  );

  // Invites and roles. The database lets only the owner do these.
  const invite = useCallback(
    async (email: string, role: Exclude<TripRole, "owner">) => {
      if (!supabase) return false;
      const row = { id: crypto.randomUUID(), trip_id: id, email: email.trim().toLowerCase(), role, user_id: null, display_name: null, color: null };
      const ok = await check(supabase.from("trip_members").insert(row));
      if (ok) setMembers((list) => [...list, row]);
      return ok;
    },
    [supabase, id, check],
  );
  /** Someone who isn't on the app: just a name, to split costs with. */
  const addByName = useCallback(
    async (name: string) => {
      if (!supabase) return false;
      const row = { id: crypto.randomUUID(), trip_id: id, email: null, role: "viewer" as const, user_id: null, display_name: name.trim().slice(0, 60), color: null };
      const ok = await check(supabase.from("trip_members").insert(row));
      if (ok) setMembers((list) => [...list, row]);
      return ok;
    },
    [supabase, id, check],
  );
  /** Gives a name-only person an email: they join the trip when they sign in with it. */
  const setMemberEmail = useCallback(
    async (memberId: string, email: string) => {
      if (!supabase) return false;
      const clean = email.trim().toLowerCase();
      const ok = await check(supabase.from("trip_members").update({ email: clean }).eq("id", memberId));
      if (ok) setMembers((list) => list.map((m) => (m.id === memberId ? { ...m, email: clean } : m)));
      return ok;
    },
    [supabase, check],
  );
  const setRole = useCallback(
    (memberId: string, role: Exclude<TripRole, "owner">) => {
      setMembers((list) => list.map((m) => (m.id === memberId ? { ...m, role } : m)));
      if (supabase) check(supabase.from("trip_members").update({ role }).eq("id", memberId));
    },
    [supabase, check],
  );
  const removeMember = useCallback(
    async (memberId: string) => {
      setMembers((list) => list.filter((m) => m.id !== memberId));
      if (supabase) return check(supabase.from("trip_members").delete().eq("id", memberId));
      return false;
    },
    [supabase, check],
  );

  return {
    id,
    supabase,
    state,
    trip,
    me,
    role,
    canEdit,
    addByName,
    setMemberEmail,
    members,
    bookings: useRows("trip_bookings", bookings, setBookings, check, supabase),
    stops: useRows("trip_stops", stops, setStops, check, supabase),
    links: useRows("trip_links", links, setLinks, check, supabase),
    todos: useRows("trip_todos", todos, setTodos, check, supabase),
    days,
    saveDay,
    photos: photos.urls,
    uploadPhoto,
    removePhoto,
    updateTrip,
    deleteTrip,
    invite,
    setRole,
    removeMember,
    error,
    report,
    clearError: () => setError(null),
  };
}

export type TripApi = ReturnType<typeof useTripState>;
const Ctx = createContext<TripApi | null>(null);

export function TripProvider({ id, children }: { id: string; children: React.ReactNode }) {
  const api = useTripState(id);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useTrip(): TripApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTrip needs <TripProvider>");
  return ctx;
}
