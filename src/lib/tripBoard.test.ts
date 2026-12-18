import { describe, expect, it } from "vitest";
import { BOARD_H, BOARD_W, angleTo, backZ, fitScale, frontZ, spreadOffset, tidy } from "./tripBoard";

describe("board helpers", () => {
  it("keeps items on the sheet with sane sizes and angles", () => {
    const t = tidy({ x: -900, y: 50.4, w: 5, h: 99999, rotation: 370 });
    expect(t.w).toBe(30);
    expect(t.h).toBe(BOARD_H);
    expect(t.x).toBe(-15);
    expect(t.rotation).toBe(10);
    expect(tidy({ x: BOARD_W + 500, y: 0, w: 200, h: 100, rotation: -200 })).toMatchObject({ x: BOARD_W - 100, rotation: 160 });
  });
  it("layers", () => {
    expect(frontZ([{ z: 1 }, { z: 7 }])).toBe(8);
    expect(backZ([{ z: 1 }, { z: -2 }])).toBe(-3);
    expect(frontZ([])).toBe(1);
  });
  it("spreads new items out", () => {
    expect(spreadOffset(0)).toEqual({ dx: 0, dy: 0 });
    const a = spreadOffset(1);
    const b = spreadOffset(2);
    expect(Math.hypot(a.dx - b.dx, a.dy - b.dy)).toBeGreaterThan(50);
  });
  it("fits and rotates", () => {
    expect(fitScale(800, 2000)).toBe(0.5);
    expect(angleTo(0, 0, 0, -10)).toBeCloseTo(0);
    expect(angleTo(0, 0, 10, 0)).toBeCloseTo(90);
  });
});
