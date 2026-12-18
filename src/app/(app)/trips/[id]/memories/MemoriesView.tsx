"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LinkIcon, TicketIcon } from "@/components/icons";
import { Modal } from "@/components/top/Modal";
import { useSignedUrls } from "@/components/trips/media";
import { useTrip } from "@/components/trips/TripProvider";
import { Avatar, card, field, ghostBtn, money, primaryBtn } from "@/components/trips/parts";
import { useBoard, type BoardApi } from "@/components/trips/useBoard";
import {
  BOARD_H,
  BOARD_KINDS,
  BOARD_W,
  DEFAULT_SIZE,
  NOTE_COLORS,
  PHOTO_FRAMES,
  angleTo,
  backZ,
  fitScale,
  frontZ,
  spreadOffset,
  tilt,
  type BoardContent,
  type BoardItem,
  type BoardKind,
  type NoteColor,
} from "@/lib/tripBoard";
import { cleanUrl, tripDates } from "@/lib/trips";

const PAPER: Record<NoteColor, string> = { amber: "#F1E3B5", sage: "#DCE6D8", rose: "#EED7DE", blue: "#D9E2EC", lilac: "#E2DCEC" };
const INK: Record<NoteColor, string> = { amber: "#8A6A1F", sage: "#4F6F5A", rose: "#A4506B", blue: "#4A6787", lilac: "#6E5C96" };
const STICKERS = ["✨", "⭐", "❤️", "🌸", "☀️", "🌙", "📸", "🍜", "🍣", "☕", "🍦", "🗼", "⛩️", "🏯", "🚄", "✈️", "🎌", "🎉", "😋", "🥹", "💯", "5/5"];

export function MemoriesView() {
  const t = useTranslations("Trips.board");
  const api = useTrip();
  const B = useBoard();
  const [editing, setEditing] = useState<{ item: BoardItem; isNew: boolean } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const centre = useRef<() => { x: number; y: number }>(() => ({ x: BOARD_W / 2, y: BOARD_H / 2 }));

  const paths = B.items.map((i) => i.content.path).filter((p): p is string => Boolean(p));
  const urls = useSignedUrls(api.supabase, paths);
  const url = (p?: string) => (p ? (urls.urls.get(p) ?? api.photos.get(p)) : undefined);

  const make = (kind: BoardKind, content: BoardContent): BoardItem => {
    const c = centre.current();
    const size = DEFAULT_SIZE[kind];
    const off = spreadOffset(B.items.length);
    const id = crypto.randomUUID();
    return {
      id,
      trip_id: api.id,
      kind,
      x: c.x - size.w / 2 + off.dx,
      y: c.y - size.h / 2 + off.dy,
      w: size.w,
      h: size.h,
      rotation: kind === "text" ? 0 : tilt(id),
      z: frontZ(B.items),
      content,
      created_by: api.me ?? "",
    };
  };

  const addKind = async (kind: BoardKind) => {
    if (kind === "tape") {
      const it = make("tape", { color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)] });
      await B.add(it);
      setSelected(it.id);
      return;
    }
    const content: BoardContent =
      kind === "note" ? { color: "amber", text: "" } : kind === "text" ? { color: "sage", text: "" } : kind === "photo" ? { frame: "polaroid" } : kind === "sticker" ? { emoji: "✨" } : {};
    setEditing({ item: make(kind, content), isNew: true });
  };

  const saveEdit = async (item: BoardItem, photo: File | null) => {
    let content = item.content;
    if (photo) {
      const p = await api.uploadPhoto(photo, "board");
      if (!p) return;
      const old = item.content.path;
      content = { ...content, path: p };
      if (old && old !== p && !editing?.isNew) api.removePhoto(old);
    }
    if (editing?.isNew) {
      await B.add({ ...item, content });
      setSelected(item.id);
    } else await B.update(item.id, { content });
    setEditing(null);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
      <Board
        B={B}
        url={url}
        selected={selected}
        setSelected={setSelected}
        onAdd={addKind}
        onEdit={(item) => setEditing({ item, isNew: false })}
        centreRef={centre}
      />
      <div className="flex flex-col gap-4">
        <Albums />
        <Numbers count={B.items.length} photos={B.items.filter((i) => i.kind === "photo").length} />
        <section className={`${card} p-5`}>
          <h2 className="font-semibold">{t("howTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("howBody")}</p>
        </section>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} label={t("item")}>
        {editing && (
          <ItemEditor
            key={editing.item.id}
            item={editing.item}
            isNew={editing.isNew}
            photoUrl={url(editing.item.content.path)}
            onSave={saveEdit}
            onDelete={
              editing.isNew
                ? undefined
                : () => {
                    B.remove(editing.item);
                    api.removePhoto(editing.item.content.path);
                    setEditing(null);
                    setSelected(null);
                  }
            }
          />
        )}
      </Modal>
    </div>
  );
}

type Drag = { id: string; mode: "move" | "resize" | "rotate"; px: number; py: number; start: BoardItem; moved: boolean };

function Board({
  B,
  url,
  selected,
  setSelected,
  onAdd,
  onEdit,
  centreRef,
}: {
  B: BoardApi;
  url: (p?: string) => string | undefined;
  selected: string | null;
  setSelected: (id: string | null) => void;
  onAdd: (k: BoardKind) => void;
  onEdit: (item: BoardItem) => void;
  centreRef: React.RefObject<() => { x: number; y: number }>;
}) {
  const t = useTranslations("Trips.board");
  const api = useTrip();
  const wrap = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const scaleRef = useRef(scale);
  const drag = useRef<Drag | null>(null);
  const canTouch = useCallback((it: BoardItem) => it.created_by === api.me || api.canEdit, [api.me, api.canEdit]);

  const fit = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    setScale(fitScale(el.clientWidth - 2, Math.max(el.clientHeight, 300) - 2));
  }, []);

  // Open zoomed to fit the whole board (needs the measured width, so it runs after layout).
  useLayoutEffect(() => {
    fit();
  }, [fit]);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  // Where new things land: the middle of what's on screen.
  useEffect(() => {
    centreRef.current = () => {
      const el = wrap.current;
      if (!el) return { x: BOARD_W / 2, y: BOARD_H / 2 };
      return { x: (el.scrollLeft + el.clientWidth / 2) / scale, y: (el.scrollTop + el.clientHeight / 2) / scale };
    };
  }, [scale, centreRef]);

  // Two-finger pinch on phones zooms the board.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let startDist = 0;
    let startScale = 1;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        startDist = dist(e);
        startScale = scaleRef.current;
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !startDist) return;
      e.preventDefault();
      setScale(Math.max(0.15, Math.min(2, (startScale * dist(e)) / startDist)));
    };
    const onEnd = () => (startDist = 0);
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, []);
  const begin = (e: React.PointerEvent, item: BoardItem, mode: Drag["mode"]) => {
    e.stopPropagation();
    setSelected(item.id);
    if (!canTouch(item)) return;
    e.preventDefault();
    drag.current = { id: item.id, mode, px: e.clientX, py: e.clientY, start: item, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.px) / scale;
    const dy = (e.clientY - d.py) / scale;
    if (!d.moved && Math.hypot(dx, dy) * scale < 3) return;
    d.moved = true;
    const s = d.start;
    if (d.mode === "move") B.move(d.id, { x: s.x + dx, y: s.y + dy });
    else if (d.mode === "resize") {
      if (s.kind === "sticker") {
        const side = Math.max(30, Math.max(s.w + dx, s.h + dy));
        B.move(d.id, { w: side, h: side });
      } else B.move(d.id, { w: Math.max(30, s.w + dx), h: Math.max(30, s.h + dy) });
    } else {
      const r = sheet.current!.getBoundingClientRect();
      const cx = r.left + (s.x + s.w / 2) * scale;
      const cy = r.top + (s.y + s.h / 2) * scale;
      let a = angleTo(cx, cy, e.clientX, e.clientY);
      if (e.shiftKey) a = Math.round(a / 15) * 15;
      B.move(d.id, { rotation: a });
    }
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    const now = B.items.find((x) => x.id === d.id);
    if (now) B.update(d.id, { x: now.x, y: now.y, w: now.w, h: now.h, rotation: now.rotation });
  };

  const sel = B.items.find((i) => i.id === selected) ?? null;
  const zoomBy = (f: number) => setScale((s) => Math.max(0.15, Math.min(2, Math.round(s * f * 100) / 100)));
  const nameOf = (uid: string) => {
    const i = api.members.findIndex((m) => m.user_id === uid);
    return i >= 0 ? { m: api.members[i], i } : null;
  };

  return (
    <section className={`${card} relative overflow-hidden`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div role="toolbar" aria-label={t("add")} className="flex flex-wrap gap-1 rounded-full border border-line bg-paper p-1">
          {BOARD_KINDS.map((k) => (
            <button key={k} type="button" onClick={() => onAdd(k)} className="h-8 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-card hover:text-ink">
              + {t(`kind.${k}`)}
            </button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted" aria-live="polite">
          {B.save === "saving" ? t("saving") : B.save === "error" ? t("notSaved") : t("saved")}
          {B.here.length > 0 && <> · {t("here", { names: B.here.join(", ") })}</>}
        </span>
      </div>

      <div
        ref={wrap}
        className="relative h-[62vh] min-h-[360px] overflow-auto bg-paper lg:h-[640px]"
        style={{ touchAction: "pan-x pan-y" }}
        onPointerDown={() => setSelected(null)}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div style={{ width: BOARD_W * scale, height: BOARD_H * scale }} className="relative">
          <div
            ref={sheet}
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: BOARD_W,
              height: BOARD_H,
              transform: `scale(${scale})`,
              backgroundImage: "radial-gradient(var(--line) 1.5px, transparent 1.5px)",
              backgroundSize: "28px 28px",
            }}
          >
            {!B.loaded ? null : B.items.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="max-w-md text-center text-2xl text-muted">{t("empty")}</p>
              </div>
            ) : null}
            {[...B.items]
              .sort((a, b) => a.z - b.z)
              .map((it) => {
                const on = it.id === selected;
                const who = nameOf(it.created_by);
                return (
                  <div
                    key={it.id}
                    data-board-item={it.kind}
                    onPointerDown={(e) => begin(e, it, "move")}
                    onDoubleClick={() => canTouch(it) && it.kind !== "tape" && onEdit(it)}
                    className={`absolute select-none ${canTouch(it) ? "cursor-grab active:cursor-grabbing" : ""}`}
                    style={{
                      left: it.x,
                      top: it.y,
                      width: it.w,
                      height: it.h,
                      zIndex: it.z + 1000,
                      transform: `rotate(${it.rotation}deg)`,
                      touchAction: "none",
                      outline: on ? `${2 / scale}px solid var(--sage)` : undefined,
                      outlineOffset: 4 / scale,
                    }}
                  >
                    <ItemView item={it} url={url(it.content.path)} author={who} />
                    {on && canTouch(it) && (
                      <>
                        <span
                          aria-hidden
                          onPointerDown={(e) => begin(e, it, "resize")}
                          className="absolute -bottom-3 -right-3 cursor-nwse-resize rounded-sm border-2 border-sage bg-card"
                          style={{ width: 22 / scale, height: 22 / scale, touchAction: "none" }}
                        />
                        <span
                          aria-hidden
                          onPointerDown={(e) => begin(e, it, "rotate")}
                          className="absolute left-1/2 cursor-grab rounded-full border-2 border-sage bg-card"
                          style={{ width: 22 / scale, height: 22 / scale, top: -48 / scale, marginLeft: -11 / scale, touchAction: "none" }}
                        />
                      </>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {sel && canTouch(sel) && (
        <div className="absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 gap-1 rounded-full bg-ink p-1 text-sm text-paper shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => B.update(sel.id, { z: frontZ(B.items) })} className="rounded-full px-3 py-1.5 hover:bg-white/10">
            {t("front")}
          </button>
          <button type="button" onClick={() => B.update(sel.id, { z: backZ(B.items) })} className="rounded-full px-3 py-1.5 hover:bg-white/10">
            {t("back")}
          </button>
          {sel.kind === "photo" && (
            <button
              type="button"
              onClick={() => {
                const f = PHOTO_FRAMES[(PHOTO_FRAMES.indexOf(sel.content.frame ?? "polaroid") + 1) % PHOTO_FRAMES.length];
                B.update(sel.id, { content: { ...sel.content, frame: f } });
              }}
              className="rounded-full px-3 py-1.5 hover:bg-white/10"
            >
              {t("frame")}
            </button>
          )}
          {sel.kind !== "tape" && (
            <button type="button" onClick={() => onEdit(sel)} className="rounded-full px-3 py-1.5 hover:bg-white/10">
              {t("edit")}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              B.remove(sel);
              api.removePhoto(sel.content.path);
              setSelected(null);
            }}
            className="rounded-full px-3 py-1.5 text-[#F3B9A8] hover:bg-white/10"
          >
            {t("delete")}
          </button>
        </div>
      )}

      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full border border-line bg-card p-1 text-sm shadow-sm">
        <button type="button" aria-label={t("zoomOut")} onClick={() => zoomBy(1 / 1.2)} className="h-8 w-8 rounded-full hover:bg-paper">
          −
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
        <button type="button" aria-label={t("zoomIn")} onClick={() => zoomBy(1.2)} className="h-8 w-8 rounded-full hover:bg-paper">
          +
        </button>
        <button type="button" onClick={fit} className="h-8 rounded-full px-3 hover:bg-paper">
          {t("fit")}
        </button>
      </div>
    </section>
  );
}

function ItemView({ item, url, author }: { item: BoardItem; url?: string; author: { m: import("@/lib/trips").TripMember; i: number } | null }) {
  const t = useTranslations("Trips.board");
  const c = item.content;
  const color = c.color ?? "amber";
  switch (item.kind) {
    case "photo": {
      const frame = c.frame ?? "polaroid";
      const img = url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={c.caption ?? ""} draggable={false} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-sage-tint text-sm text-muted">{c.caption || t("kind.photo")}</span>
      );
      if (frame === "polaroid")
        return (
          <div className="flex h-full w-full flex-col bg-white p-3 pb-0 shadow-md">
            <div className="min-h-0 flex-1 overflow-hidden">{img}</div>
            <p className="truncate py-2 text-[15px] text-[#5b5b5b]">{c.caption}</p>
          </div>
        );
      return (
        <div className={`h-full w-full overflow-hidden shadow-md ${frame === "arch" ? "rounded-t-[999px] rounded-b-xl" : "rounded-xl"}`}>
          {img}
          {c.caption && frame !== "arch" && <p className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5 text-sm text-white">{c.caption}</p>}
        </div>
      );
    }
    case "note":
      return (
        <div className="flex h-full w-full flex-col p-4 shadow-md" style={{ background: PAPER[color] }}>
          <p className="min-h-0 flex-1 overflow-hidden whitespace-pre-wrap text-[17px] leading-snug text-[#2b2b2b]">{c.text}</p>
          {author && (
            <span className="mt-1 flex items-center gap-1.5 text-xs text-[#555]">
              <Avatar member={author.m} index={author.i} size={18} />
              {author.m.display_name ?? author.m.email.split("@")[0]}
            </span>
          )}
        </div>
      );
    case "text":
      return (
        <p className="flex h-full w-full items-center overflow-hidden whitespace-nowrap font-semibold leading-none" style={{ color: INK[color], fontSize: item.h * 0.62 }}>
          {c.text}
        </p>
      );
    case "ticket":
      return (
        <div className="flex h-full w-full items-center gap-3 rounded-lg border-2 border-dashed border-[#b9b9b9] bg-white px-4 shadow-sm">
          <TicketIcon size={22} />
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-semibold">{c.title}</span>
            <span className="block truncate text-sm text-muted">{c.detail}</span>
          </span>
        </div>
      );
    case "sticker":
      return (
        <span className="flex h-full w-full items-center justify-center rounded-full font-semibold leading-none" style={c.emoji && c.emoji.length > 2 && !/\p{Extended_Pictographic}/u.test(c.emoji) ? { background: PAPER.amber, color: INK.amber, fontSize: item.h * 0.3 } : { fontSize: item.h * 0.78 }}>
          {c.emoji}
        </span>
      );
    case "tape":
      return <div className="h-full w-full opacity-80 shadow-sm" style={{ background: PAPER[color] }} />;
    case "link": {
      let host = "";
      try {
        host = c.url ? new URL(c.url).hostname.replace(/^www\./, "") : "";
      } catch {
        /* not a URL */
      }
      return (
        <div className="flex h-full w-full items-center gap-3 rounded-xl bg-white px-4 shadow-md">
          <LinkIcon size={20} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{c.label || host}</span>
            <span className="block truncate text-xs text-muted">{host}</span>
          </span>
          {c.url && (
            <a href={c.url} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()} className="text-sage" aria-label={t("openLink")}>
              ↗
            </a>
          )}
        </div>
      );
    }
  }
}

function ItemEditor({
  item,
  isNew,
  photoUrl,
  onSave,
  onDelete,
}: {
  item: BoardItem;
  isNew: boolean;
  photoUrl?: string;
  onSave: (item: BoardItem, photo: File | null) => Promise<void>;
  onDelete?: () => void;
}) {
  const t = useTranslations("Trips.board");
  const tt = useTranslations("Trips");
  const [c, setC] = useState<BoardContent>(item.content);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState(photoUrl);
  const [link, setLink] = useState(item.content.url ?? "");
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<BoardContent>) => setC((x) => ({ ...x, ...p }));
  const k = item.kind;
  const valid =
    k === "photo" ? Boolean(photo || c.path) : k === "note" || k === "text" ? Boolean(c.text?.trim()) : k === "ticket" ? Boolean(c.title?.trim()) : k === "link" ? Boolean(cleanUrl(link)) : k === "sticker" ? Boolean(c.emoji) : true;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || busy) return;
        setBusy(true);
        const content: BoardContent = { ...c };
        if (k === "link") content.url = cleanUrl(link) ?? undefined;
        for (const key of ["text", "caption", "title", "detail", "label"] as const) if (typeof content[key] === "string") content[key] = content[key]!.slice(0, 400);
        await onSave({ ...item, content }, photo);
        setBusy(false);
      }}
      className="flex flex-col gap-3.5"
    >
      <h2 className="text-lg font-semibold">{isNew ? t("addKind", { kind: t(`kind.${k}`) }) : t("editKind", { kind: t(`kind.${k}`) })}</h2>

      {k === "photo" && (
        <>
          <label className={`${ghostBtn} cursor-pointer self-start`}>
            {preview ? tt("changePhoto") : t("pickPhoto")}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setPhoto(f);
                  setPreview(URL.createObjectURL(f));
                }
                e.target.value = "";
              }}
            />
          </label>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="" className="max-h-52 self-start rounded-lg object-contain" />}
          <input value={c.caption ?? ""} maxLength={60} onChange={(e) => set({ caption: e.target.value })} placeholder={t("captionPlaceholder")} aria-label={t("caption")} className={field} />
          <div className="flex gap-1.5">
            {PHOTO_FRAMES.map((f) => (
              <button key={f} type="button" aria-pressed={(c.frame ?? "polaroid") === f} onClick={() => set({ frame: f })} className={`h-8 rounded-full border px-3 text-sm ${(c.frame ?? "polaroid") === f ? "border-ink bg-ink text-paper" : "border-line"}`}>
                {t(`frames.${f}`)}
              </button>
            ))}
          </div>
        </>
      )}
      {(k === "note" || k === "text") && (
        <>
          {k === "note" ? (
            <textarea autoFocus value={c.text ?? ""} maxLength={400} rows={4} onChange={(e) => set({ text: e.target.value })} placeholder={t("notePlaceholder")} aria-label={t("kind.note")} className={`${field} resize-y`} />
          ) : (
            <input autoFocus value={c.text ?? ""} maxLength={40} onChange={(e) => set({ text: e.target.value })} placeholder={t("textPlaceholder")} aria-label={t("kind.text")} className={`${field} text-[15px]`} />
          )}
          <Colors value={c.color ?? (k === "note" ? "amber" : "sage")} onChange={(color) => set({ color })} ink={k === "text"} />
        </>
      )}
      {k === "ticket" && (
        <>
          <input autoFocus value={c.title ?? ""} maxLength={60} onChange={(e) => set({ title: e.target.value })} placeholder={t("ticketPlaceholder")} aria-label={t("ticketTitle")} className={`${field} text-[15px]`} />
          <input value={c.detail ?? ""} maxLength={80} onChange={(e) => set({ detail: e.target.value })} placeholder={t("ticketDetailPlaceholder")} aria-label={t("ticketDetail")} className={field} />
        </>
      )}
      {k === "sticker" && (
        <div className="grid grid-cols-8 gap-1.5">
          {STICKERS.map((s) => (
            <button key={s} type="button" aria-pressed={c.emoji === s} onClick={() => set({ emoji: s })} className={`flex h-10 items-center justify-center rounded-lg text-xl ${c.emoji === s ? "bg-sage-tint ring-2 ring-sage" : "hover:bg-paper"}`}>
              {s}
            </button>
          ))}
        </div>
      )}
      {k === "link" && (
        <>
          <input autoFocus value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-label={tt("linkUrl")} className={field} />
          <input value={c.label ?? ""} maxLength={60} onChange={(e) => set({ label: e.target.value })} placeholder={t("linkLabelPlaceholder")} aria-label={tt("linkLabel")} className={field} />
        </>
      )}

      <div className="flex items-center gap-3">
        {onDelete && (
          <button type="button" onClick={onDelete} className={`${ghostBtn} text-clay`}>
            {tt("delete")}
          </button>
        )}
        <button type="submit" disabled={!valid || busy} className={`${primaryBtn} ml-auto`}>
          {busy ? tt("saving") : isNew ? t("putOnBoard") : tt("save")}
        </button>
      </div>
    </form>
  );
}

function Colors({ value, onChange, ink }: { value: NoteColor; onChange: (c: NoteColor) => void; ink: boolean }) {
  const t = useTranslations("Trips.board");
  return (
    <div className="flex gap-2" role="radiogroup" aria-label={t("colour")}>
      {NOTE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-8 w-8 rounded-full border-2 ${value === c ? "border-ink" : "border-transparent"}`}
          style={{ background: ink ? INK[c] : PAPER[c] }}
        />
      ))}
    </div>
  );
}

/** Photo albums: the trip's links (Drive, Google Photos, iCloud, YouTube…). */
function Albums() {
  const t = useTranslations("Trips.board");
  const tt = useTranslations("Trips");
  const api = useTrip();
  const [adding, setAdding] = useState(false);
  const [u, setU] = useState("");
  const [label, setLabel] = useState("");
  const clean = cleanUrl(u);
  const host = (s: string) => {
    try {
      return new URL(s).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("albums")}</h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${ghostBtn} h-8 px-3`}>
            + {tt("link")}
          </button>
        )}
      </div>
      {api.links.rows.length === 0 && !adding && <p className="pt-2 text-sm text-muted">{t("albumsEmpty")}</p>}
      <ul className="mt-1">
        {api.links.rows.map((l) => (
          <li key={l.id} className="border-b border-line last:border-0">
            <a href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 py-2.5">
              <LinkIcon size={16} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{l.label}</span>
                <span className="block truncate text-xs text-muted">{host(l.url)}</span>
              </span>
              <span className="text-sage">↗</span>
            </a>
          </li>
        ))}
      </ul>
      {adding && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean) return;
            api.links.save({ id: crypto.randomUUID(), trip_id: api.id, url: clean, label: label.trim().slice(0, 80) || host(clean) || clean, sort_order: api.links.rows.length });
            setU("");
            setLabel("");
            setAdding(false);
          }}
          className="mt-2 flex flex-col gap-2"
        >
          <input autoFocus value={u} onChange={(e) => setU(e.target.value)} placeholder={tt("linkUrl")} aria-label={tt("linkUrl")} className={field} />
          <input value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder={t("albumLabelPlaceholder")} aria-label={tt("linkLabel")} className={field} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdding(false)} className={ghostBtn}>
              {tt("cancel")}
            </button>
            <button type="submit" disabled={!clean} className={primaryBtn}>
              {tt("add")}
            </button>
          </div>
        </form>
      )}
      <p className="mt-2 text-xs text-muted">{t("albumsHint")}</p>
    </section>
  );
}

function Numbers({ count, photos }: { count: number; photos: number }) {
  const t = useTranslations("Trips.board");
  const api = useTrip();
  const trip = api.trip!;
  const [spent, setSpent] = useState<number | null>(null);
  const canSeeBudget = api.role === "owner" || trip.show_budget;
  useEffect(() => {
    if (!api.supabase || !canSeeBudget) return;
    let cancelled = false;
    api.supabase
      .from("trip_expenses")
      .select("amount")
      .eq("trip_id", api.id)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setSpent((data as { amount: number | string }[]).reduce((s, r) => s + Number(r.amount), 0));
      });
    return () => {
      cancelled = true;
    };
  }, [api.supabase, api.id, canSeeBudget]);
  const places = new Set(api.stops.rows.map((s) => s.title.trim().toLowerCase())).size;
  const cells: [string, string][] = [
    [t("placesVisited"), String(places)],
    [t("days"), String(tripDates(trip).length || "–")],
    [t("boardItems"), String(count)],
    [t("photos"), String(photos)],
  ];
  if (canSeeBudget && spent !== null && spent > 0) cells.splice(1, 1, [t("spentPerPerson"), money(spent / Math.max(1, api.members.length))]);
  return (
    <section className={`${card} p-5`}>
      <h2 className="font-semibold">{t("numbers")}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {cells.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-paper px-3 py-2.5">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="text-lg font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
