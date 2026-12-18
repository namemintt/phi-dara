export const BOARD_KINDS = ["photo", "note", "text", "ticket", "sticker", "tape", "link"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];
export type PhotoFrame = "polaroid" | "arch" | "plain";
export const PHOTO_FRAMES: PhotoFrame[] = ["polaroid", "arch", "plain"];
export const NOTE_COLORS = ["amber", "sage", "rose", "blue", "lilac"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export type BoardContent = {
  text?: string;
  color?: NoteColor;
  path?: string;
  caption?: string;
  frame?: PhotoFrame;
  title?: string;
  detail?: string;
  emoji?: string;
  url?: string;
  label?: string;
};

export type BoardItem = {
  id: string;
  trip_id: string;
  kind: BoardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
  content: BoardContent;
  created_by: string;
  updated_at?: string;
};

export const BOARD_COLUMNS = "id, trip_id, kind, x, y, w, h, rotation, z, content, created_by, updated_at";

/** The board is a fixed sheet; the screen zooms to fit it. */
export const BOARD_W = 1600;
export const BOARD_H = 1100;

export const DEFAULT_SIZE: Record<BoardKind, { w: number; h: number }> = {
  photo: { w: 300, h: 340 },
  note: { w: 260, h: 180 },
  text: { w: 360, h: 80 },
  ticket: { w: 300, h: 110 },
  sticker: { w: 90, h: 90 },
  tape: { w: 140, h: 36 },
  link: { w: 260, h: 90 },
};

export const MIN_SIZE = 30;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps an item's box on the sheet and its numbers sane. */
export function tidy<T extends Pick<BoardItem, "x" | "y" | "w" | "h" | "rotation">>(it: T): T {
  const w = clamp(Math.round(it.w), MIN_SIZE, BOARD_W);
  const h = clamp(Math.round(it.h), MIN_SIZE, BOARD_H);
  let r = it.rotation % 360;
  if (r > 180) r -= 360;
  if (r < -180) r += 360;
  return {
    ...it,
    w,
    h,
    x: clamp(Math.round(it.x), -w / 2, BOARD_W - w / 2),
    y: clamp(Math.round(it.y), -h / 2, BOARD_H - h / 2),
    rotation: Math.round(r * 10) / 10,
  };
}

/** The z for "bring to front" / "send to back". */
export function frontZ(items: Pick<BoardItem, "z">[]): number {
  return items.reduce((m, i) => Math.max(m, i.z), 0) + 1;
}
export function backZ(items: Pick<BoardItem, "z">[]): number {
  return items.reduce((m, i) => Math.min(m, i.z), 0) - 1;
}

/** A small random tilt, so things look pinned by hand. */
export const tilt = (seed: string) => {
  let n = 0;
  for (const c of seed) n = (n * 31 + c.charCodeAt(0)) | 0;
  return ((Math.abs(n) % 9) - 4) * 0.75;
};

/** The zoom that fits the whole sheet in a box of this width/height. */
export function fitScale(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 0.5;
  return Math.max(0.1, Math.min(1.5, Math.min(width / BOARD_W, height / BOARD_H)));
}

/** Rotation (degrees) from the item centre to a point, with 0 = straight up. */
export function angleTo(cx: number, cy: number, px: number, py: number): number {
  return (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
}

/**
 * Where the n-th new item lands, around a centre point: a sunflower spiral,
 * so things added one after another don't pile up on top of each other.
 */
export function spreadOffset(n: number): { dx: number; dy: number } {
  if (n <= 0) return { dx: 0, dy: 0 };
  const r = 150 * Math.sqrt(n);
  const a = n * 2.399963; // golden angle in radians
  return { dx: Math.round(r * Math.cos(a)), dy: Math.round(r * Math.sin(a)) };
}
