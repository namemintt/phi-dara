"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BOARD_COLUMNS, tidy, type BoardItem } from "@/lib/tripBoard";
import { useTrip } from "./TripProvider";

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));
const normalize = (i: BoardItem): BoardItem => ({
  ...i,
  x: num(i.x),
  y: num(i.y),
  w: num(i.w),
  h: num(i.h),
  rotation: num(i.rotation),
  z: num(i.z),
  content: i.content ?? {},
});

export type SaveState = "saved" | "saving" | "error";

/**
 * The trip's memories board. Changes show at once here, are saved in the
 * background, and arrive live from everyone else on the trip.
 */
export function useBoard() {
  const { supabase, id, me, members, report } = useTrip();
  const [items, setItems] = useState<BoardItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [save, setSave] = useState<SaveState>("saved");
  const [here, setHere] = useState<string[]>([]);
  const pending = useRef(0);
  // While I'm dragging an item, ignore live echoes of it so it doesn't jump.
  const busyIds = useRef(new Set<string>());

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("trip_board_items").select(BOARD_COLUMNS).eq("trip_id", id).order("z");
    if (error) return report(error.message);
    setItems(((data ?? []) as BoardItem[]).map(normalize));
    setLoaded(true);
  }, [supabase, id, report]);

  useEffect(() => {
    // Loading is async; the state updates land after the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Live: other people's changes, and who else has the board open.
  const myName = members.find((m) => m.user_id === me)?.display_name ?? "";
  useEffect(() => {
    if (!supabase || !me) return;
    const ch = supabase
      .channel(`trip-board:${id}`, { config: { presence: { key: me } } })
      .on("postgres_changes", { event: "*", schema: "public", table: "trip_board_items", filter: `trip_id=eq.${id}` }, (p) => {
        if (p.eventType === "DELETE") {
          const gone = (p.old as { id?: string }).id;
          if (gone) setItems((list) => list.filter((x) => x.id !== gone));
          return;
        }
        const row = normalize(p.new as BoardItem);
        if (busyIds.current.has(row.id)) return;
        setItems((list) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row]));
      })
      .on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<{ name: string }>();
        setHere(
          Object.entries(state)
            .filter(([k]) => k !== me)
            .map(([, v]) => v[0]?.name || "")
            .filter(Boolean),
        );
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") ch.track({ name: myName });
      });
    // Fallback when live updates aren't reaching us: catch up on coming back.
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      supabase.removeChannel(ch);
    };
  }, [supabase, id, me, myName, load]);

  const track = useCallback(
    async (res: PromiseLike<{ error: { message: string } | null }>) => {
      pending.current += 1;
      setSave("saving");
      const { error } = await res;
      pending.current -= 1;
      if (error) {
        setSave("error");
        report(error.message);
        load();
        return false;
      }
      if (!pending.current) setSave("saved");
      return true;
    },
    [report, load],
  );

  const add = useCallback(
    async (item: Omit<BoardItem, "created_by">) => {
      if (!supabase || !me) return false;
      const row = { ...tidy(item), created_by: me };
      setItems((list) => [...list, row]);
      return track(supabase.from("trip_board_items").insert(row));
    },
    [supabase, me, track],
  );

  /** Changes on screen only (while dragging). */
  const move = useCallback((itemId: string, p: Partial<BoardItem>) => {
    busyIds.current.add(itemId);
    setItems((list) => list.map((x) => (x.id === itemId ? { ...x, ...p } : x)));
  }, []);

  /** Saves an item's new place, size, layer or content. */
  const update = useCallback(
    async (itemId: string, p: Partial<BoardItem>) => {
      if (!supabase) return false;
      let next: BoardItem | undefined;
      setItems((list) =>
        list.map((x) => {
          if (x.id !== itemId) return x;
          next = tidy({ ...x, ...p });
          return next;
        }),
      );
      busyIds.current.delete(itemId);
      const fields = { ...p };
      if (next && ("x" in p || "y" in p || "w" in p || "h" in p || "rotation" in p)) Object.assign(fields, { x: next.x, y: next.y, w: next.w, h: next.h, rotation: next.rotation });
      delete (fields as Partial<BoardItem>).id;
      delete (fields as Partial<BoardItem>).created_by;
      return track(supabase.from("trip_board_items").update(fields).eq("id", itemId));
    },
    [supabase, track],
  );

  const remove = useCallback(
    async (item: BoardItem) => {
      if (!supabase) return;
      setItems((list) => list.filter((x) => x.id !== item.id));
      await track(supabase.from("trip_board_items").delete().eq("id", item.id));
    },
    [supabase, track],
  );

  return { loaded, items, save, here, add, move, update, remove };
}

export type BoardApi = ReturnType<typeof useBoard>;
