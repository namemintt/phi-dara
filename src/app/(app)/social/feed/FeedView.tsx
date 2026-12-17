"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { Check } from "@/components/Check";
import { moneyField } from "@/components/money/EntryForm";
import { BrandAvatar, BrandForm, BrandSwitcher } from "@/components/social/BrandSwitcher";
import { Connections, MetaReturn } from "@/components/social/Connections";
import { PostForm } from "@/components/social/PostForm";
import { useSocial } from "@/components/social/SocialProvider";
import { PlatformBadge, Segmented, StatusPill, socialCard } from "@/components/social/parts";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import { formatDate, type DateKey } from "@/lib/dates";
import { PLATFORMS, PLATFORM_INFO, compact, feedOrder, followerSummary, newPost, type Platform, type SocialPost } from "@/lib/social";
import { useToday } from "@/lib/useToday";

const TILE_TONES = ["bg-[#efe4d6]", "bg-[#dfe7ef]", "bg-[#e9e1ef]", "bg-[#dcc8b9]", "bg-[#c9d6c3]", "bg-[#ecdca8]", "bg-[#cbd8e3]", "bg-[#dccfe0]", "bg-[#e8c9c9]"];
const FEED_PLATFORMS: Platform[] = ["ig", "tt", "fb", "yt", "x"];

export function FeedView() {
  const today = useToday();
  if (!today) return <div className="h-96" aria-hidden />;
  return <FeedScreen today={today} />;
}

function FeedScreen({ today }: { today: DateKey }) {
  const t = useTranslations("Social");
  const api = useSocial();
  const brand = api.brand;
  const available = useMemo(() => {
    const set = new Set<Platform>(Object.keys(brand?.weekly_goals ?? {}) as Platform[]);
    for (const p of api.posts) set.add(p.platform);
    // Instagram, TikTok and Facebook are always there; others once they have posts.
    for (const p of ["ig", "tt", "fb"] as Platform[]) set.add(p);
    return PLATFORMS.filter((p) => set.has(p) && FEED_PLATFORMS.includes(p));
  }, [api.posts, brand]);
  const [platform, setPlatform] = useState<Platform>("ig");
  const current = available.includes(platform) ? platform : available[0];
  const tiles = feedOrder(api.posts, current);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = tiles.find((p) => p.id === selectedId) ?? tiles.find((p) => p.status !== "posted") ?? tiles[0] ?? null;
  const [editing, setEditing] = useState<{ post: SocialPost; isNew: boolean } | null>(null);
  const [profile, setProfile] = useState(false);

  /** Dragging one planned tile onto another swaps their dates, so the grid order follows. */
  function swap(fromId: string, toId: string) {
    const a = api.posts.find((p) => p.id === fromId);
    const b = api.posts.find((p) => p.id === toId);
    if (!a || !b || a.id === b.id || a.status === "posted" || b.status === "posted") return;
    api.updatePost(a.id, { date: b.date, time: b.time });
    api.updatePost(b.id, { date: a.date, time: a.time });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-1 text-3xl font-bold tracking-tight">{t("feedTitle")}</h1>
        <BrandSwitcher />
        <Segmented label={t("platform")} value={current} onChange={setPlatform} options={available.map((p) => ({ value: p, label: PLATFORM_INFO[p].name }))} />
        <p className="text-sm text-muted">{t("feedHint")}</p>
        <button
          type="button"
          onClick={() => brand && setEditing({ post: newPost(brand.id, { platform: current, date: today }), isNew: true })}
          className="ml-auto h-10 rounded-full bg-sage px-5 text-sm font-semibold text-white dark:text-paper"
        >
          + {t("newPost")}
        </button>
      </div>

      <MetaReturn />
      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}

      {!api.loaded || !brand ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <section className={`${socialCard} overflow-hidden p-0`}>
            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-center gap-4">
                <span className="rounded-full p-[3px]" style={{ background: "linear-gradient(135deg, var(--amber), var(--selfcare))" }}>
                  <span className="block rounded-full border-[3px] border-card">
                    <BrandAvatar brand={brand} size={68} />
                  </span>
                </span>
                <ProfileCounts posts={api.posts.filter((p) => p.platform === current && p.status === "posted").length} platform={current} today={today} />
              </div>
              <div className="text-sm leading-snug">
                <p className="font-semibold">{brand.handle ? `@${brand.handle}` : brand.name}</p>
                {brand.bio && <p className="whitespace-pre-line">{brand.bio}</p>}
                {brand.link && <p className="text-work">{brand.link}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setProfile(true)} className="h-8 rounded-lg bg-paper text-sm font-semibold hover:bg-sage-tint">
                  {t("editProfile")}
                </button>
                <Link href="/social/stats" className="flex h-8 items-center justify-center rounded-lg bg-paper text-sm font-semibold hover:bg-sage-tint">
                  {t("logNumbers")}
                </Link>
              </div>
            </div>
            {tiles.length === 0 ? (
              <p className="border-t border-line p-5 text-sm text-muted">{t("feedEmpty")}</p>
            ) : (
              <div className="grid grid-cols-3 gap-0.5">
                {tiles.map((p, i) => (
                  <Tile key={p.id} post={p} tone={TILE_TONES[i % TILE_TONES.length]} selected={p.id === selected?.id} onSelect={() => setSelectedId(p.id)} onSwap={swap} />
                ))}
              </div>
            )}
          </section>

          <div className="flex flex-col gap-5">
            {selected && <Detail key={`${selected.id}:${selected.caption ?? ""}`} post={selected} onEdit={() => setEditing({ post: selected, isNew: false })} />}
            <Connections />
            <section className={`${socialCard} bg-paper/60`}>
              <h2 className="text-base font-semibold">{t("howTitle")}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t("howBody")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 rounded border-[1.5px] border-dashed border-lilac" /> {t("legendPlanned")}
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 rounded bg-sage/40" /> {t("legendPosted")}
                </span>
                <span>▶ {t("format_reel")} · ❐ {t("format_carousel")}</span>
              </div>
            </section>
          </div>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} label={t("editPost")}>
        {editing && brand && (
          <PostForm
            post={editing.post}
            brand={brand}
            isNew={editing.isNew}
            onDone={() => setEditing(null)}
            onSaved={() => setSelectedId(editing.post.id)}
          />
        )}
      </Modal>
      <Modal open={profile} onClose={() => setProfile(false)} label={t("brandSettingsTitle")}>
        {profile && brand && <BrandForm brand={brand} onDone={() => setProfile(false)} canDelete={false} />}
      </Modal>
    </div>
  );
}

function ProfileCounts({ posts, platform, today }: { posts: number; platform: Platform; today: DateKey }) {
  const t = useTranslations("Social");
  const { followers, brand } = useSocial();
  const latest = followerSummary(followers, today, today).get(platform)?.now ?? null;
  const following = brand?.following[platform] ?? null;
  const cell = (v: string, l: string) => (
    <div className="flex flex-col items-center">
      <span className="text-lg font-bold">{v}</span>
      <span className="text-xs text-muted">{l}</span>
    </div>
  );
  return (
    <div className="flex flex-1 justify-around">
      {cell(String(posts), t("posts"))}
      {cell(compact(latest), t("followers"))}
      {cell(compact(following), t("following"))}
    </div>
  );
}

function Tile({
  post,
  tone,
  selected,
  onSelect,
  onSwap,
}: {
  post: SocialPost;
  tone: string;
  selected: boolean;
  onSelect: () => void;
  onSwap: (from: string, to: string) => void;
}) {
  const t = useTranslations("Social");
  const { covers } = useSocial();
  const [over, setOver] = useState(false);
  const planned = post.status !== "posted";
  const cover = post.cover_path ? covers.get(post.cover_path) : (post.image_url ?? undefined);
  const icon = post.format === "reel" || post.format === "video" || post.format === "live" ? "▶" : post.format === "carousel" ? "❐" : null;
  return (
    <button
      type="button"
      draggable={planned}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", `tile:${post.id}`)}
      onDragOver={(e) => {
        if (!planned) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const [kind, id] = e.dataTransfer.getData("text/plain").split(":");
        if (kind === "tile") onSwap(id, post.id);
      }}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${post.title}, ${t(`status_${post.status}`)}`}
      className={`relative flex aspect-[3/4] flex-col justify-end overflow-hidden p-2 text-left ${cover ? "bg-paper" : tone} ${
        planned ? "outline-dashed outline-[1.5px] -outline-offset-[3px] outline-lilac" : ""
      } ${selected ? "ring-[3px] ring-inset ring-sage" : ""} ${over ? "brightness-90" : ""}`}
    >
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {icon && <span className={`absolute right-2 top-1.5 text-xs ${cover ? "text-white drop-shadow" : "text-ink-soft"}`}>{icon}</span>}
      <span className={`relative ${cover ? "rounded-lg bg-black/45 p-1.5 text-white" : "text-[#1f2a24]"}`}>
        <span className="line-clamp-2 text-xs font-semibold leading-snug">{post.title}</span>
        <span className="block text-[10px] opacity-80">
          {t(`status_${post.status}`)}
          {planned && post.date ? ` · ${formatDate(post.date, { month: "short", day: "numeric" })}` : ""}
        </span>
      </span>
    </button>
  );
}

function Detail({ post, onEdit }: { post: SocialPost; onEdit: () => void }) {
  const t = useTranslations("Social");
  const { updatePost, uploadCover, covers } = useSocial();
  const [caption, setCaption] = useState(post.caption ?? "");
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const cover = post.cover_path ? covers.get(post.cover_path) : (post.image_url ?? undefined);
  const limit = PLATFORM_INFO[post.platform].limit;
  const len = caption.length + (post.hashtags ? post.hashtags.length + 1 : 0);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    const path = await uploadCover(post, f);
    setUploading(false);
    if (path) updatePost(post.id, { cover_path: path });
  }

  return (
    <section className={`${socialCard} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <PlatformBadge platform={post.platform} />
        <span>
          {t(`format_${post.format}`)}
          {post.date ? ` · ${formatDate(post.date, { weekday: "short", month: "short", day: "numeric" })}` : ""}
          {post.time ? `, ${post.time}` : ""}
        </span>
        <StatusPill status={post.status} />
        <button type="button" onClick={onEdit} className="ml-auto rounded-full border border-line px-3 py-1 text-sm text-ink hover:bg-sage-tint">
          {t("editAll")}
        </button>
      </div>
      <h2 className="text-xl font-semibold">{post.title}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
        <button
          type="button"
          onClick={() => file.current?.click()}
          className="relative flex aspect-[3/4] w-[120px] items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-dashed border-lilac bg-lilac/10 text-center text-sm text-lilac hover:bg-lilac/20"
        >
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="px-2">{uploading ? t("uploading") : `+ ${t("addCover")}`}</span>
          )}
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
          <span>
            {t("caption")}
            {limit ? ` · ${len.toLocaleString()} / ${limit.toLocaleString()}` : ""}
          </span>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 5000))}
            onBlur={() => caption !== (post.caption ?? "") && updatePost(post.id, { caption: caption.trim() || null })}
            rows={4}
            placeholder={t("captionPlaceholder")}
            className={`${moneyField} resize-y text-sm font-normal normal-case tracking-normal text-ink ${limit && len > limit ? "border-clay" : ""}`}
          />
          {post.hashtags && <span className="text-sm font-normal normal-case tracking-normal text-muted">{post.hashtags}</span>}
        </label>
      </div>
      {post.checklist.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.checklist.map((it, i) => (
            <span key={i} className="flex items-center gap-1.5 rounded-full border border-line py-1 pl-1.5 pr-3 text-sm">
              <Check
                checked={it.done}
                label={it.text}
                onChange={() => updatePost(post.id, { checklist: post.checklist.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}
              />
              <span className={it.done ? "text-muted line-through" : ""}>{it.text}</span>
            </span>
          ))}
        </div>
      )}
      {post.publish_state === "queued" && post.publish_at && (
        <p className="text-sm text-sage">⏱ {t("autoPostWhen", { date: post.date ?? "", time: post.time ?? "" })}</p>
      )}
      {post.publish_state === "failed" && post.publish_error && <p className="text-sm text-clay">{t("sendFailed", { error: post.publish_error })}</p>}
      {post.status !== "posted" && (
        <button
          type="button"
          onClick={() => updatePost(post.id, { status: "posted", posted_at: new Date().toISOString() })}
          className="self-start rounded-full bg-sage px-4 py-2 text-sm font-semibold text-white dark:text-paper"
        >
          ✓ {t("markPosted")}
        </button>
      )}
    </section>
  );
}
