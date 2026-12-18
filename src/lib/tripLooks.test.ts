import { describe, expect, it } from "vitest";
import { closet, guessCategory, looksByDay, looksByPlace, packingList, type PackItem, type TripLook } from "./tripLooks";

const look = (p: Partial<TripLook>): TripLook => ({
  id: Math.random().toString(36).slice(2),
  trip_id: "t",
  user_id: "u",
  date: null,
  place: null,
  title: "Look",
  photo_path: null,
  inspo_path: null,
  inspo_url: null,
  items: [],
  tip: null,
  shared: false,
  sort_order: 0,
  ...p,
});

describe("guessCategory", () => {
  it("sorts shoes and extras", () => {
    expect(guessCategory("Slip-on loafers")).toBe("shoes");
    expect(guessCategory("Sneakers (wear on plane)")).toBe("shoes");
    expect(guessCategory("Power bank")).toBe("extras");
    expect(guessCategory("Tote")).toBe("extras");
    expect(guessCategory("Puffer jacket")).toBe("clothes");
  });
});

describe("packingList", () => {
  it("counts an item reused across looks once, keeps ticks and hand-added items", () => {
    const looks = [look({ items: ["Cardigan", "Sneakers"] }), look({ items: ["cardigan ", "Mini skirt"] })];
    const rows: PackItem[] = [
      { id: "1", trip_id: "t", user_id: "u", name: "Cardigan", category: "clothes", packed: true, manual: false },
      { id: "2", trip_id: "t", user_id: "u", name: "Power bank", category: "extras", packed: false, manual: true },
      { id: "3", trip_id: "t", user_id: "u", name: "Old item", category: "clothes", packed: true, manual: false },
    ];
    const list = packingList(looks, rows);
    expect(list.map((l) => l.name)).toEqual(["Cardigan", "Mini skirt", "Sneakers", "Power bank"]);
    expect(list[0]).toMatchObject({ packed: true, looks: 2 });
    expect(list.find((l) => l.name === "Old item")).toBeUndefined();
  });
});

describe("closet + grouping", () => {
  it("ranks items by how many looks use them", () => {
    const a = look({ id: "a", items: ["Jeans", "Tee"] });
    const b = look({ id: "b", items: ["jeans"] });
    expect(closet([a, b])[0]).toEqual({ name: "Jeans", looks: ["a", "b"] });
  });
  it("groups by day in trip order with undated last, and by place", () => {
    const ls = [look({ date: "2027-01-06" }), look({ date: "2027-01-05" }), look({}), look({ place: "Kyoto" }), look({ place: "Asakusa" })];
    const g = looksByDay(ls, ["2027-01-05", "2027-01-06"]);
    expect(g.map((x) => x.date)).toEqual(["2027-01-05", "2027-01-06", null]);
    expect(looksByPlace(ls).map((x) => x.place)).toEqual(["Asakusa", "Kyoto", null]);
  });
});
