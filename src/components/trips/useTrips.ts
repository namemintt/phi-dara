"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { MEMBER_COLUMNS, TRIP_COLUMNS, normalizeTrip, type Trip, type TripMember } from "@/lib/trips";
import { uploadTripPhoto, useSignedUrls } from "./media";

/** A trip on the list, with what its cards need to show. */
export type TripSummary = Trip & {
  members: TripMember[];
  bookings: { status: "booked" | "to_book" }[];
  todos: { done: boolean }[];
};

export type NewTrip = Pick<Trip, "name" | "places" | "start_date" | "end_date">;

/** All trips the person is on. Joins any trips they were invited to first. */
export function useTrips() {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      // Invites wait under an email until that person shows up.
      await supabase.rpc("claim_trip_invites");
      const { data, error } = await supabase
        .from("trips")
        .select(`${TRIP_COLUMNS}, members:trip_members(${MEMBER_COLUMNS}), bookings:trip_bookings(status), todos:trip_todos(done)`)
        .order("start_date", { nullsFirst: false });
      if (cancelled) return;
      if (error) return setError(error.message);
      setTrips(
        ((data ?? []) as unknown as TripSummary[]).map((t) => ({
          ...normalizeTrip(t),
          members: [...(t.members ?? [])].sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0)),
          bookings: t.bookings ?? [],
          todos: t.todos ?? [],
        })),
      );
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, reloadKey]);

  const covers = useSignedUrls(
    supabase,
    trips.map((t) => t.cover_path).filter((p): p is string => Boolean(p)),
  );

  /** Creates the trip (the database adds its owner) and returns its id. */
  const addTrip = useCallback(
    async (input: NewTrip, cover: File | null): Promise<string | null> => {
      if (!supabase) return null;
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;
      const id = crypto.randomUUID();
      const { error } = await supabase.from("trips").insert({ id, owner_id: auth.user.id, ...input });
      if (error) {
        setError(error.message);
        return null;
      }
      if (cover) {
        const up = await uploadTripPhoto(supabase, id, cover);
        if ("path" in up && up.path) await supabase.from("trips").update({ cover_path: up.path }).eq("id", id);
        else if (up.error) setError(up.error);
      }
      setReloadKey((k) => k + 1);
      return id;
    },
    [supabase],
  );

  return { trips, loaded, error, clearError: () => setError(null), addTrip, covers: covers.urls };
}
