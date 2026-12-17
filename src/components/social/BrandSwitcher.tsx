"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { moneyField } from "../money/EntryForm";
import { Modal } from "../top/Modal";
import { useSocial } from "./SocialProvider";
import { PLATFORMS, PLATFORM_INFO, brandColor, type Brand, type Platform } from "@/lib/social";
import { ROUTINE_COLORS, routineBg } from "@/lib/selfcare";

export function BrandAvatar({ brand, size = 28 }: { brand: Brand; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white dark:text-paper ${routineBg[brandColor(brand)]}`}
    >
      {brand.name.trim().charAt(0).toUpperCase() || "•"}
    </span>
  );
}

/** Picks which brand the Social pages show; also opens brand settings. */
export function BrandSwitcher() {
  const t = useTranslations("Social");
  const { brands, brand, setBrandId } = useSocial();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | "new" | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!brand) return <div className="h-10 w-40" aria-hidden />;
  const active = brands.filter((b) => !b.archived_at);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-full border border-line bg-card pl-1.5 pr-3 text-sm font-semibold hover:bg-sage-tint"
      >
        <BrandAvatar brand={brand} />
        <span className="max-w-[10rem] truncate">{brand.name}</span>
        <span aria-hidden className="text-muted">
          ▾
        </span>
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-12 z-40 w-64 rounded-2xl border border-line bg-card p-1.5 shadow-lg">
          <p className="px-2.5 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{t("brands")}</p>
          {active.map((b) => (
            <button
              key={b.id}
              type="button"
              role="menuitemradio"
              aria-checked={b.id === brand.id}
              onClick={() => {
                setBrandId(b.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-sage-tint ${b.id === brand.id ? "font-semibold" : ""}`}
            >
              <BrandAvatar brand={b} size={24} />
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
              {b.id === brand.id && <span className="text-sage">✓</span>}
            </button>
          ))}
          <div className="my-1 border-t border-line" />
          <button type="button" role="menuitem" onClick={() => (setEditing("new"), setOpen(false))} className="w-full rounded-xl px-2.5 py-2 text-left text-sm hover:bg-sage-tint">
            + {t("addBrand")}
          </button>
          <button type="button" role="menuitem" onClick={() => (setEditing(brand), setOpen(false))} className="w-full rounded-xl px-2.5 py-2 text-left text-sm hover:bg-sage-tint">
            {t("brandSettings", { name: brand.name })}
          </button>
        </div>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} label={t("brandSettingsTitle")}>
        {editing && <BrandForm brand={editing === "new" ? null : editing} onDone={() => setEditing(null)} canDelete={active.length > 1} />}
      </Modal>
    </div>
  );
}

const SHOWN: Platform[] = ["ig", "tt", "fb", "yt", "x", "line"];

export function BrandForm({ brand, onDone, canDelete }: { brand: Brand | null; onDone: () => void; canDelete: boolean }) {
  const t = useTranslations("Social");
  const { saveBrand, removeBrand, brands } = useSocial();
  const [name, setName] = useState(brand?.name ?? "");
  const [handle, setHandle] = useState(brand?.handle ?? "");
  const [bio, setBio] = useState(brand?.bio ?? "");
  const [link, setLink] = useState(brand?.link ?? "");
  const [color, setColor] = useState(brand ? brandColor(brand) : ROUTINE_COLORS[brands.length % ROUTINE_COLORS.length]);
  const [pillars, setPillars] = useState((brand?.pillars ?? ["Tips", "Behind the scenes"]).join(", "));
  const [goals, setGoals] = useState<Record<string, string>>(() =>
    Object.fromEntries(PLATFORMS.map((p) => [p, brand?.weekly_goals[p] ? String(brand.weekly_goals[p]) : ""])),
  );
  const [following, setFollowing] = useState<Record<string, string>>(() =>
    Object.fromEntries(PLATFORMS.map((p) => [p, brand?.following[p] !== undefined ? String(brand.following[p]) : ""])),
  );
  const [confirm, setConfirm] = useState(false);

  const nums = (rec: Record<string, string>) => {
    const out: Partial<Record<Platform, number>> = {};
    for (const p of PLATFORMS) {
      const v = Math.round(Number(rec[p]));
      if (rec[p].trim() && Number.isFinite(v) && v >= 0) out[p] = Math.min(v, 99_999_999);
    }
    return out;
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    saveBrand({
      id: brand?.id ?? crypto.randomUUID(),
      name: name.trim().slice(0, 60),
      handle: handle.trim().replace(/^@/, "").slice(0, 40) || null,
      bio: bio.trim().slice(0, 300) || null,
      link: link.trim().slice(0, 200) || null,
      color,
      pillars: [...new Set(pillars.split(",").map((s) => s.trim().slice(0, 40)).filter(Boolean))].slice(0, 12),
      weekly_goals: Object.fromEntries(Object.entries(nums(goals)).filter(([, v]) => v > 0)),
      following: nums(following),
      sort_order: brand?.sort_order ?? brands.length,
      archived_at: brand?.archived_at ?? null,
    });
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{brand ? t("editBrand") : t("addBrand")}</h2>
        <p className="text-sm text-muted">{t("brandHint")}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("brandName")}
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t("brandNamePlaceholder")} className={`${moneyField} font-normal`} />
        </label>
        <div className="flex gap-1 pb-1.5" role="radiogroup" aria-label={t("color")}>
          {ROUTINE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={c}
              onClick={() => setColor(c)}
              className={`h-6 w-6 rounded-full ${routineBg[c]} ${color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : ""}`}
            />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("handle")}
          <input value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={41} placeholder="@yourname" className={`${moneyField} font-normal`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("link")}
          <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={200} placeholder="linktr.ee/…" className={`${moneyField} font-normal`} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("bio")}
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={2} className={`${moneyField} resize-none font-normal`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("pillars")}
        <input value={pillars} onChange={(e) => setPillars(e.target.value)} placeholder="Tips, Case study, Behind the scenes" className={`${moneyField} font-normal`} />
        <span className="text-xs font-normal text-muted">{t("pillarsHint")}</span>
      </label>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("perPlatform")}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_88px_100px] items-center gap-x-3 gap-y-1.5 text-sm">
          <span />
          <span className="text-xs text-muted">{t("postsPerWeek")}</span>
          <span className="text-xs text-muted">{t("followingCount")}</span>
          {SHOWN.map((p) => (
            <PlatformRow
              key={p}
              platform={p}
              goal={goals[p]}
              following={following[p]}
              onGoal={(v) => setGoals((g) => ({ ...g, [p]: v }))}
              onFollowing={(v) => setFollowing((g) => ({ ...g, [p]: v }))}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        {brand && canDelete && (
          <button
            type="button"
            onClick={() => {
              if (!confirm) return setConfirm(true);
              removeBrand(brand.id);
              onDone();
            }}
            className="h-10 rounded-full px-3 text-sm font-medium text-clay hover:bg-clay/10"
          >
            {confirm ? t("deleteBrandConfirm") : t("deleteBrand")}
          </button>
        )}
        <button type="button" onClick={onDone} className="ml-auto h-10 rounded-full px-4 text-sm font-medium text-muted hover:text-ink">
          {t("cancel")}
        </button>
        <button type="submit" disabled={!name.trim()} className="h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white disabled:opacity-50 dark:text-paper">
          {t("save")}
        </button>
      </div>
    </form>
  );
}

function PlatformRow({
  platform,
  goal,
  following,
  onGoal,
  onFollowing,
}: {
  platform: Platform;
  goal: string;
  following: string;
  onGoal: (v: string) => void;
  onFollowing: (v: string) => void;
}) {
  const name = PLATFORM_INFO[platform].name;
  return (
    <>
      <span className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${PLATFORM_INFO[platform].dot}`} />
        {name}
      </span>
      <input aria-label={`${name} posts per week`} inputMode="numeric" value={goal} onChange={(e) => onGoal(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="0" className={`${moneyField} py-1.5`} />
      <input aria-label={`${name} following`} inputMode="numeric" value={following} onChange={(e) => onFollowing(e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="–" className={`${moneyField} py-1.5`} />
    </>
  );
}
