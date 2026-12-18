"use client";

import { useCallback, useEffect, useState } from "react";
import { LOOK_COLUMNS, PACK_COLUMNS, cleanItem, type PackCategory, type PackItem, type TripLook } from "@/lib/tripLooks";
import { useTrip } from "./TripProvider";

/** My looks and shared ones from others on the trip, plus my packing list. */
export function useLooks() {
  const { supabase, id, me, report } = useTrip();
  const [looks, setLooks] = useState<TripLook[]>([]);
  const [pack, setPack] = useState<PackItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!supabase || !me) return;
    let cancelled = false;
    (async () => {
      const [l, p] = await Promise.all([
        supabase.from("trip_looks").select(LOOK_COLUMNS).eq("trip_id", id).order("sort_order"),
        supabase.from("trip_pack_items").select(PACK_COLUMNS).eq("trip_id", id).eq("user_id", me).order("created_at"),
      ]);
      if (cancelled) return;
      const err = l.error ?? p.error;
      if (err) return report(err.message);
      setLooks(((l.data ?? []) as TripLook[]).map((x) => ({ ...x, items: x.items ?? [] })));
      setPack((p.data ?? []) as PackItem[]);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, id, me, report]);

  const run = useCallback(
    async (res: PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await res;
      if (error) report(error.message);
      return !error;
    },
    [report],
  );

  const saveLook = useCallback(
    async (look: TripLook) => {
      if (!supabase) return false;
      setLooks((list) => (list.some((x) => x.id === look.id) ? list.map((x) => (x.id === look.id ? look : x)) : [...list, look]));
      return run(supabase.from("trip_looks").upsert(look));
    },
    [supabase, run],
  );

  const removeLook = useCallback(
    async (look: TripLook) => {
      if (!supabase) return;
      setLooks((list) => list.filter((x) => x.id !== look.id));
      await run(supabase.from("trip_looks").delete().eq("id", look.id));
    },
    [supabase, run],
  );

  /** Ticks an item (making its row the first time) or adds one by hand. */
  const setPacked = useCallback(
    async (name: string, category: PackCategory, packed: boolean, row: PackItem | null, manual = false) => {
      if (!supabase || !me) return;
      if (row) {
        setPack((list) => list.map((x) => (x.id === row.id ? { ...x, packed } : x)));
        await run(supabase.from("trip_pack_items").update({ packed }).eq("id", row.id));
        return;
      }
      const item: PackItem = { id: crypto.randomUUID(), trip_id: id, user_id: me, name: cleanItem(name), category, packed, manual };
      setPack((list) => [...list, item]);
      await run(supabase.from("trip_pack_items").insert(item));
    },
    [supabase, me, id, run],
  );

  const removePackItem = useCallback(
    async (row: PackItem) => {
      if (!supabase) return;
      setPack((list) => list.filter((x) => x.id !== row.id));
      await run(supabase.from("trip_pack_items").delete().eq("id", row.id));
    },
    [supabase, run],
  );

  return { loaded, looks, pack, saveLook, removeLook, setPacked, removePackItem };
}
