import { addDays, startOfWeek, type DateKey } from "./dates";
import { ROUTINE_COLORS, type RoutineColor } from "./selfcare";

export const PLATFORMS = ["ig", "tt", "fb", "yt", "x", "line", "other"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_INFO: Record<Platform, { name: string; short: string; badge: string; dot: string; limit: number | null }> = {
  ig: { name: "Instagram", short: "IG", badge: "bg-selfcare text-white", dot: "bg-selfcare", limit: 2200 },
  tt: { name: "TikTok", short: "TT", badge: "bg-ink text-paper", dot: "bg-ink", limit: 4000 },
  fb: { name: "Facebook", short: "FB", badge: "bg-work text-white", dot: "bg-work", limit: 63206 },
  yt: { name: "YouTube", short: "YT", badge: "bg-clay text-white", dot: "bg-clay", limit: 5000 },
  x: { name: "X", short: "X", badge: "bg-ink-soft text-paper", dot: "bg-ink-soft", limit: 280 },
  line: { name: "LINE", short: "LN", badge: "bg-sage text-white", dot: "bg-sage", limit: null },
  other: { name: "Other", short: "•", badge: "bg-muted text-white", dot: "bg-muted", limit: null },
};

export const FORMATS = ["post", "reel", "carousel", "story", "video", "live"] as const;
export type PostFormat = (typeof FORMATS)[number];

export const STATUSES = ["idea", "drafting", "ready", "scheduled", "posted"] as const;
export type PostStatus = (typeof STATUSES)[number];

/** Pill colours for each status. */
export const STATUS_STYLE: Record<PostStatus, string> = {
  idea: "bg-line/70 text-ink-soft",
  drafting: "bg-amber/20 text-amber",
  ready: "bg-work/15 text-work",
  scheduled: "bg-lilac/20 text-lilac",
  posted: "bg-sage-tint text-sage",
};

export type ChecklistItem = { text: string; done: boolean };

export type Brand = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  link: string | null;
  color: string;
  pillars: string[];
  weekly_goals: Partial<Record<Platform, number>>;
  following: Partial<Record<Platform, number>>;
  sort_order: number;
  archived_at: string | null;
};

export type SocialPost = {
  id: string;
  brand_id: string;
  title: string;
  platform: Platform;
  format: PostFormat;
  status: PostStatus;
  date: DateKey | null;
  time: string | null;
  caption: string | null;
  hashtags: string | null;
  pillar: string | null;
  asset_url: string | null;
  post_url: string | null;
  cover_path: string | null;
  checklist: ChecklistItem[];
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  posted_at: string | null;
  sort_order: number;
  /** id on Instagram/Facebook once it's live there */
  external_id: string | null;
  /** picture from Instagram/Facebook for posts pulled in from there */
  image_url: string | null;
  /** queued = Phi Dara sends it at publish_at */
  publish_state: "queued" | "publishing" | "published" | "failed" | null;
  publish_at: string | null;
  publish_error: string | null;
};

/** A brand's linked Instagram account or Facebook Page (the token stays on the server). */
export type SocialAccount = {
  id: string;
  brand_id: string;
  platform: "ig" | "fb";
  external_id: string;
  username: string | null;
  name: string | null;
  picture_url: string | null;
  token_expires_at: string | null;
  connected_at: string;
  last_synced_at: string | null;
  last_error: string | null;
};

export const ACCOUNT_COLUMNS = "id, brand_id, platform, external_id, username, name, picture_url, token_expires_at, connected_at, last_synced_at, last_error";

/** Platforms Phi Dara can post to and read numbers from. */
export const CONNECTABLE = ["ig", "fb"] as const;
export const canConnect = (p: Platform): p is "ig" | "fb" => p === "ig" || p === "fb";

/** Why a post can't be sent automatically, or null if it can. */
export function autoPostProblem(p: Pick<SocialPost, "platform" | "format" | "cover_path" | "caption" | "title">): "platform" | "format" | "image" | null {
  if (!canConnect(p.platform)) return "platform";
  if (p.platform === "ig" && !["post", "story"].includes(p.format)) return "format";
  if (p.platform === "fb" && p.format !== "post") return "format";
  if (p.platform === "ig" && !p.cover_path) return "image";
  return null;
}

export type SocialIdea = {
  id: string;
  brand_id: string;
  text: string;
  pillar: string | null;
  platforms: Platform[];
  pinned: boolean;
};

export type FollowerLog = { id: string; brand_id: string; platform: Platform; date: DateKey; followers: number };

export const BRAND_COLUMNS = "id, name, handle, bio, link, color, pillars, weekly_goals, following, sort_order, archived_at";
export const POST_COLUMNS =
  "id, brand_id, title, platform, format, status, date, time, caption, hashtags, pillar, asset_url, post_url, cover_path, checklist, reach, likes, comments, saves, shares, posted_at, sort_order, external_id, image_url, publish_state, publish_at, publish_error";
export const IDEA_COLUMNS = "id, brand_id, text, pillar, platforms, pinned";
export const FOLLOWER_COLUMNS = "id, brand_id, platform, date, followers";

export const brandColor = (b: Pick<Brand, "color"> | undefined): RoutineColor =>
  (ROUTINE_COLORS as readonly string[]).includes(b?.color ?? "") ? (b!.color as RoutineColor) : "sage";

const obj = <T,>(v: unknown): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : ({} as T));
const n = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

export const normalizeBrand = (b: Brand): Brand => ({
  ...b,
  pillars: Array.isArray(b.pillars) ? b.pillars : [],
  weekly_goals: obj(b.weekly_goals),
  following: obj(b.following),
});

export const normalizePost = (p: SocialPost): SocialPost => ({
  ...p,
  time: p.time ? p.time.slice(0, 5) : null,
  checklist: Array.isArray(p.checklist) ? p.checklist : [],
  reach: n(p.reach),
  likes: n(p.likes),
  comments: n(p.comments),
  saves: n(p.saves),
  shares: n(p.shares),
});

export const normalizeIdea = (i: SocialIdea): SocialIdea => ({ ...i, platforms: Array.isArray(i.platforms) ? i.platforms : [] });

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { text: "Shoot", done: false },
  { text: "Edit", done: false },
  { text: "Caption", done: false },
];

export function newPost(brandId: string, patch: Partial<SocialPost> = {}): SocialPost {
  return {
    id: crypto.randomUUID(),
    brand_id: brandId,
    title: "",
    platform: "ig",
    format: "post",
    status: "drafting",
    date: null,
    time: null,
    caption: null,
    hashtags: null,
    pillar: null,
    asset_url: null,
    post_url: null,
    cover_path: null,
    checklist: DEFAULT_CHECKLIST.map((c) => ({ ...c })),
    reach: null,
    likes: null,
    comments: null,
    saves: null,
    shares: null,
    posted_at: null,
    sort_order: Date.now() / 1e6,
    external_id: null,
    image_url: null,
    publish_state: null,
    publish_at: null,
    publish_error: null,
    ...patch,
  };
}

/** Earliest first; untimed posts after timed ones on the same day. */
export function byDateTime(a: SocialPost, b: SocialPost) {
  return (a.date ?? "").localeCompare(b.date ?? "") || (a.time ?? "99").localeCompare(b.time ?? "99") || a.sort_order - b.sort_order;
}

/** A post that should have gone out but isn't marked Posted. */
export const isLate = (p: SocialPost, today: DateKey) => p.status !== "posted" && p.date !== null && p.date < today;

/** Posts per platform in the week of `day` (planned or posted, not bare ideas). */
export function weekCounts(posts: SocialPost[], day: DateKey) {
  const start = startOfWeek(day);
  const end = addDays(start, 6);
  const done = new Map<Platform, number>();
  const planned = new Map<Platform, number>();
  for (const p of posts) {
    if (!p.date || p.date < start || p.date > end || p.status === "idea") continue;
    planned.set(p.platform, (planned.get(p.platform) ?? 0) + 1);
    if (p.status === "posted") done.set(p.platform, (done.get(p.platform) ?? 0) + 1);
  }
  return { done, planned };
}

/**
 * The grid as it will look: planned posts (newest date first) on top of the
 * ones already posted. Ideas without a date stay out.
 */
export function feedOrder(posts: SocialPost[], platform: Platform) {
  const mine = posts.filter((p) => p.platform === platform && p.date && p.format !== "story" && p.status !== "idea");
  const planned = mine.filter((p) => p.status !== "posted").sort(byDateTime).reverse();
  const posted = mine.filter((p) => p.status === "posted").sort(byDateTime).reverse();
  return [...planned, ...posted];
}

export const interactions = (p: SocialPost) => (p.likes ?? 0) + (p.comments ?? 0) + (p.saves ?? 0) + (p.shares ?? 0);
export const hasNumbers = (p: SocialPost) => [p.reach, p.likes, p.comments, p.saves, p.shares].some((v) => v !== null);

/** Interactions ÷ reach across the posts that have a reach, as a ratio. */
export function engagementRate(posts: SocialPost[]) {
  let reach = 0;
  let acts = 0;
  for (const p of posts) {
    if (!p.reach) continue;
    reach += p.reach;
    acts += interactions(p);
  }
  return reach ? acts / reach : null;
}

export function bestPost(posts: SocialPost[]) {
  let best: SocialPost | null = null;
  for (const p of posts) if (p.reach !== null && (best === null || p.reach > (best.reach ?? 0))) best = p;
  return best;
}

/** Latest count per platform, and the change since the last count before `from`. */
export function followerSummary(logs: FollowerLog[], from: DateKey, to: DateKey) {
  const out = new Map<Platform, { now: number; change: number | null; date: DateKey }>();
  const sorted = [...logs].filter((l) => l.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  for (const platform of new Set(sorted.map((l) => l.platform))) {
    const mine = sorted.filter((l) => l.platform === platform);
    const last = mine[mine.length - 1];
    const before = [...mine].reverse().find((l) => l.date < from);
    const base = before ?? mine.find((l) => l.date >= from && l !== last);
    out.set(platform, { now: last.followers, change: base ? last.followers - base.followers : null, date: last.date });
  }
  return out;
}

/** Saturday-ish weekly points: the last count logged in each of the past `weeks` weeks. */
export function followerSeries(logs: FollowerLog[], platform: Platform, today: DateKey, weeks = 8) {
  const mine = logs.filter((l) => l.platform === platform).sort((a, b) => a.date.localeCompare(b.date));
  const start = startOfWeek(today);
  const points: { week: DateKey; value: number | null }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const wStart = addDays(start, -7 * i);
    const wEnd = addDays(wStart, 6);
    const inWeek = mine.filter((l) => l.date >= wStart && l.date <= wEnd);
    points.push({ week: wStart, value: inWeek.length ? inWeek[inWeek.length - 1].followers : null });
  }
  return points;
}

/** 12,400 → "12.4k" */
export function compact(v: number | null) {
  if (v === null) return "–";
  if (Math.abs(v) >= 1e6) return `${+(v / 1e6).toFixed(1)}m`;
  if (Math.abs(v) >= 1e3) return `${+(v / 1e3).toFixed(1)}k`;
  return String(v);
}

/** One short line from the numbers, or null when there isn't enough to say. */
export function socialNote(posts: SocialPost[]): { key: "formatSaves"; format: PostFormat; times: number } | null {
  const withSaves = posts.filter((p) => p.saves !== null);
  const byFormat = new Map<PostFormat, number[]>();
  for (const p of withSaves) byFormat.set(p.format, [...(byFormat.get(p.format) ?? []), p.saves!]);
  const avg = [...byFormat.entries()].filter(([, v]) => v.length >= 2).map(([f, v]) => [f, v.reduce((a, b) => a + b, 0) / v.length] as const);
  if (avg.length < 2) return null;
  avg.sort((a, b) => b[1] - a[1]);
  const [top, second] = avg;
  if (!second[1] || top[1] / second[1] < 1.5) return null;
  return { key: "formatSaves", format: top[0], times: Math.round((top[1] / second[1]) * 10) / 10 };
}

export const parseCount = (s: string) => {
  const t = s.trim().toLowerCase().replace(/,/g, "");
  if (!t) return null;
  const m = /^(\d+(?:\.\d+)?)([km])?$/.exec(t);
  if (!m) return NaN;
  return Math.round(Number(m[1]) * (m[2] === "m" ? 1e6 : m[2] === "k" ? 1e3 : 1));
};
