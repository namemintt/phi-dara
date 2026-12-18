import type { DateKey } from "./dates";

export type TripLook = {
  id: string;
  trip_id: string;
  user_id: string;
  date: DateKey | null;
  place: string | null;
  title: string;
  photo_path: string | null;
  inspo_path: string | null;
  inspo_url: string | null;
  items: string[];
  tip: string | null;
  shared: boolean;
  sort_order: number;
};
export type PackCategory = "clothes" | "shoes" | "extras";
export const PACK_CATEGORIES: PackCategory[] = ["clothes", "shoes", "extras"];
export type PackItem = {
  id: string;
  trip_id: string;
  user_id: string;
  name: string;
  category: PackCategory;
  packed: boolean;
  manual: boolean;
};

export const LOOK_COLUMNS = "id, trip_id, user_id, date, place, title, photo_path, inspo_path, inspo_url, items, tip, shared, sort_order";
export const PACK_COLUMNS = "id, trip_id, user_id, name, category, packed, manual";

const SHOES = /\b(shoes?|sneakers?|trainers?|loafers?|boots?|sandals?|heels?|flats|slippers?|flip[- ]?flops?|mules?|clogs?|crocs)\b/i;
const EXTRAS =
  /\b(bag|tote|backpack|purse|hat|cap|beret|beanie|scarf|gloves?|sunglasses|glasses|umbrella|socks?|tights|belt|jewel\w*|earrings?|necklace|watch|power ?bank|charger|adapter|heattech|hand ?warmers?|camera|sunscreen|lip\w*)\b/i;

/** A best guess at where an item goes on the packing list. */
export function guessCategory(name: string): PackCategory {
  if (SHOES.test(name)) return "shoes";
  if (EXTRAS.test(name)) return "extras";
  return "clothes";
}

/** "Wide jeans " → "Wide jeans": trimmed, single spaces, max 40 chars. */
export const cleanItem = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 40);
const key = (s: string) => cleanItem(s).toLowerCase();

export type PackLine = { name: string; category: PackCategory; packed: boolean; looks: number; row: PackItem | null };

/**
 * The packing list: every item from my looks once (however many looks use it),
 * plus things added by hand. Ticks live in stored rows.
 */
export function packingList(looks: Pick<TripLook, "items">[], rows: PackItem[]): PackLine[] {
  const byKey = new Map(rows.map((r) => [key(r.name), r]));
  const out = new Map<string, PackLine>();
  for (const l of looks) {
    for (const raw of l.items) {
      const name = cleanItem(raw);
      if (!name) continue;
      const k = key(name);
      const cur = out.get(k);
      if (cur) {
        cur.looks += 1;
        continue;
      }
      const row = byKey.get(k) ?? null;
      out.set(k, { name: row?.name ?? name, category: row?.category ?? guessCategory(name), packed: row?.packed ?? false, looks: 1, row });
    }
  }
  for (const r of rows) {
    const k = key(r.name);
    if (!out.has(k) && r.manual) out.set(k, { name: r.name, category: r.category, packed: r.packed, looks: 0, row: r });
  }
  const order = (c: PackCategory) => PACK_CATEGORIES.indexOf(c);
  return [...out.values()].sort((a, b) => order(a.category) - order(b.category));
}

/** Every distinct item across looks, most used first: "my closet" for the trip. */
export function closet(looks: Pick<TripLook, "items" | "id">[]): { name: string; looks: string[] }[] {
  const out = new Map<string, { name: string; looks: string[] }>();
  for (const l of looks)
    for (const raw of l.items) {
      const name = cleanItem(raw);
      if (!name) continue;
      const k = key(name);
      const cur = out.get(k) ?? { name, looks: [] };
      if (!cur.looks.includes(l.id)) cur.looks.push(l.id);
      out.set(k, cur);
    }
  return [...out.values()].sort((a, b) => b.looks.length - a.looks.length || a.name.localeCompare(b.name));
}

/** Looks by day (in trip order), then those with no day. */
export function looksByDay(looks: TripLook[], dates: DateKey[]): { date: DateKey | null; looks: TripLook[] }[] {
  const groups: { date: DateKey | null; looks: TripLook[] }[] = [];
  for (const d of dates) {
    const on = looks.filter((l) => l.date === d);
    if (on.length) groups.push({ date: d, looks: on.sort((a, b) => a.sort_order - b.sort_order) });
  }
  const rest = looks.filter((l) => !l.date || !dates.includes(l.date));
  if (rest.length) groups.push({ date: null, looks: rest.sort((a, b) => a.sort_order - b.sort_order) });
  return groups;
}

export function looksByPlace(looks: TripLook[]): { place: string | null; looks: TripLook[] }[] {
  const m = new Map<string, TripLook[]>();
  for (const l of looks) {
    const k = l.place?.trim() || "";
    m.set(k, [...(m.get(k) ?? []), l]);
  }
  return [...m.entries()]
    .sort(([a], [b]) => (a ? (b ? a.localeCompare(b) : -1) : 1))
    .map(([place, ls]) => ({ place: place || null, looks: ls }));
}
