"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { OTHER_VIEWS, SOCIAL_CHANGED, notifySocialChanged } from "@/lib/events";
import {
  ACCOUNT_COLUMNS,
  BRAND_COLUMNS,
  FOLLOWER_COLUMNS,
  IDEA_COLUMNS,
  POST_COLUMNS,
  normalizeBrand,
  normalizeIdea,
  normalizePost,
  type Brand,
  type FollowerLog,
  type SocialAccount,
  type SocialIdea,
  type SocialPost,
} from "@/lib/social";

type Res = PromiseLike<{ error: { message: string } | null }>;
const BRAND_KEY = "social-brand";
export const COVER_BUCKET = "social-covers";

function useSocialState() {
  const supabase = useMemo(() => (supabaseConfigured ? createClient() : null), []);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandId, setBrandIdState] = useState<string | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [ideas, setIdeas] = useState<SocialIdea[]>([]);
  const [followers, setFollowers] = useState<FollowerLog[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [covers, setCovers] = useState<Map<string, string>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const seeding = useRef(false);

  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(SOCIAL_CHANGED, reload);
    return () => window.removeEventListener(SOCIAL_CHANGED, reload);
  }, []);

  const check = useCallback(async (res: Res) => {
    const { error } = await res;
    if (error) {
      setError(error.message);
      setReloadKey((k) => k + 1);
      return false;
    }
    return true;
  }, []);

  // Brands first; the first visit makes "My account".
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    supabase
      .from("social_brands")
      .select(BRAND_COLUMNS)
      .order("sort_order")
      .then(async ({ data, error }) => {
        if (cancelled) return;
        if (error) return setError(error.message);
        let list = ((data ?? []) as Brand[]).map(normalizeBrand);
        if (list.length === 0 && !seeding.current) {
          seeding.current = true;
          const first: Brand = {
            id: crypto.randomUUID(),
            name: "My account",
            handle: null,
            bio: null,
            link: null,
            color: "sage",
            pillars: ["Tips", "Behind the scenes", "Personal"],
            weekly_goals: { ig: 3 },
            following: {},
            sort_order: 0,
            archived_at: null,
          };
          const { error: e } = await supabase.from("social_brands").insert(first);
          if (cancelled) return;
          if (e) return setError(e.message);
          list = [first];
        }
        setBrands(list);
        const saved = localStorage.getItem(BRAND_KEY);
        const active = list.filter((b) => !b.archived_at);
        setBrandIdState((cur) => {
          const want = cur ?? saved;
          return active.some((b) => b.id === want) ? want : (active[0]?.id ?? null);
        });
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, reloadKey]);

  // Then everything for the chosen brand.
  useEffect(() => {
    if (!supabase || !brandId) return;
    let cancelled = false;
    Promise.all([
      supabase.from("social_posts").select(POST_COLUMNS).eq("brand_id", brandId).order("date"),
      supabase.from("social_ideas").select(IDEA_COLUMNS).eq("brand_id", brandId).order("created_at", { ascending: false }),
      supabase.from("social_followers").select(FOLLOWER_COLUMNS).eq("brand_id", brandId).order("date"),
      supabase.from("social_accounts").select(ACCOUNT_COLUMNS).eq("brand_id", brandId),
    ]).then(([p, i, f, a]) => {
      if (cancelled) return;
      // Linked accounts are optional; an error there shouldn't block the page.
      setAccounts(((a.data ?? []) as SocialAccount[]).filter((x) => x.brand_id === brandId));
      const err = p.error ?? i.error ?? f.error;
      if (err) return setError(err.message);
      setPosts(((p.data ?? []) as SocialPost[]).map(normalizePost).filter((x) => x.brand_id === brandId));
      setIdeas(((i.data ?? []) as SocialIdea[]).map(normalizeIdea).filter((x) => x.brand_id === brandId));
      setFollowers(((f.data ?? []) as FollowerLog[]).filter((x) => x.brand_id === brandId));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, brandId, reloadKey]);

  // Short-lived links for cover images in the private bucket.
  const coverPaths = useMemo(() => posts.map((p) => p.cover_path).filter((x): x is string => Boolean(x)), [posts]);
  // Paths already asked for, so a missing file isn't asked for again and again.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!supabase) return;
    const missing = coverPaths.filter((p) => !asked.current.has(p));
    if (!missing.length) return;
    for (const p of missing) asked.current.add(p);
    supabase.storage
      .from(COVER_BUCKET)
      .createSignedUrls(missing, 60 * 60)
      .then(({ data }) => {
        const found = (data ?? []).filter((d) => d.path && d.signedUrl);
        if (!found.length) return;
        setCovers((m) => {
          const next = new Map(m);
          for (const d of found) next.set(d.path!, d.signedUrl!);
          return next;
        });
      });
  }, [supabase, coverPaths]);

  const setBrandId = useCallback((id: string) => {
    localStorage.setItem(BRAND_KEY, id);
    setLoaded(false);
    setBrandIdState(id);
  }, []);

  const saveBrand = useCallback(
    async (brand: Brand) => {
      const exists = brands.some((b) => b.id === brand.id);
      setBrands((list) => (exists ? list.map((b) => (b.id === brand.id ? brand : b)) : [...list, brand]));
      if (!supabase) return;
      if (exists) {
        const { id, ...patch } = brand;
        await check(supabase.from("social_brands").update(patch).eq("id", id));
      } else if (await check(supabase.from("social_brands").insert(brand))) {
        setBrandId(brand.id);
      }
    },
    [supabase, check, brands, setBrandId],
  );

  const removeBrand = useCallback(
    (id: string) => {
      const rest = brands.filter((b) => b.id !== id);
      setBrands(rest);
      if (brandId === id) {
        const next = rest.find((b) => !b.archived_at);
        if (next) setBrandId(next.id);
      }
      if (supabase) check(supabase.from("social_brands").delete().eq("id", id)).then((ok) => ok && notifySocialChanged());
    },
    [supabase, check, brands, brandId, setBrandId],
  );

  const savePost = useCallback(
    async (post: SocialPost) => {
      const exists = posts.some((p) => p.id === post.id);
      setPosts((list) => (exists ? list.map((p) => (p.id === post.id ? post : p)) : [...list, post]));
      if (!supabase) return false;
      const ok = exists
        ? await check(supabase.from("social_posts").update(withoutId(post)).eq("id", post.id))
        : await check(supabase.from("social_posts").insert(post));
      if (ok) window.dispatchEvent(new Event(OTHER_VIEWS));
      return ok;
    },
    [supabase, check, posts],
  );

  const updatePost = useCallback(
    (id: string, patch: Partial<SocialPost>) => {
      setPosts((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      if (supabase) check(supabase.from("social_posts").update(patch).eq("id", id)).then((ok) => ok && window.dispatchEvent(new Event(OTHER_VIEWS)));
    },
    [supabase, check],
  );

  const removePost = useCallback(
    (post: SocialPost) => {
      setPosts((list) => list.filter((p) => p.id !== post.id));
      if (!supabase) return;
      check(supabase.from("social_posts").delete().eq("id", post.id));
      if (post.cover_path) supabase.storage.from(COVER_BUCKET).remove([post.cover_path]);
    },
    [supabase, check],
  );

  /** Uploads a cover and returns its storage path. */
  const uploadCover = useCallback(
    async (post: SocialPost, file: File) => {
      if (!supabase) return null;
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) return null;
      // Instagram only takes JPEG, so every cover is stored as one.
      const jpeg = await toJpeg(file).catch(() => null);
      if (!jpeg) {
        setError("That image couldn't be read. Try a JPEG or PNG.");
        return null;
      }
      const path = `${uid}/${post.id}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from(COVER_BUCKET).upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
      if (error) {
        setError(error.message);
        return null;
      }
      setCovers((m) => new Map(m).set(path, URL.createObjectURL(jpeg)));
      if (post.cover_path) supabase.storage.from(COVER_BUCKET).remove([post.cover_path]);
      return path;
    },
    [supabase],
  );

  const saveIdea = useCallback(
    (idea: SocialIdea) => {
      const exists = ideas.some((i) => i.id === idea.id);
      setIdeas((list) => (exists ? list.map((i) => (i.id === idea.id ? idea : i)) : [idea, ...list]));
      if (!supabase) return;
      check(exists ? supabase.from("social_ideas").update(withoutId(idea)).eq("id", idea.id) : supabase.from("social_ideas").insert(idea));
    },
    [supabase, check, ideas],
  );

  const removeIdea = useCallback(
    (id: string) => {
      setIdeas((list) => list.filter((i) => i.id !== id));
      if (supabase) check(supabase.from("social_ideas").delete().eq("id", id));
    },
    [supabase, check],
  );

  /** An idea dropped on a day becomes a post being drafted. */
  const ideaToPost = useCallback(
    async (idea: SocialIdea, post: SocialPost) => {
      setIdeas((list) => list.filter((i) => i.id !== idea.id));
      await savePost(post);
      if (supabase) check(supabase.from("social_ideas").delete().eq("id", idea.id));
    },
    [supabase, check, savePost],
  );

  const logFollowers = useCallback(
    async (rows: Omit<FollowerLog, "id">[]) => {
      if (!rows.length) return;
      const withIds = rows.map((r) => ({ id: crypto.randomUUID(), ...r }));
      setFollowers((list) => [
        ...list.filter((l) => !rows.some((r) => r.platform === l.platform && r.date === l.date)),
        ...withIds,
      ]);
      if (supabase) await check(supabase.from("social_followers").upsert(withIds, { onConflict: "brand_id,platform,date" }));
    },
    [supabase, check],
  );

  /** Calls the "meta" Edge Function, which holds the Instagram/Facebook tokens. */
  const meta = useCallback(
    async <T,>(body: Record<string, unknown>): Promise<T> => {
      if (!supabase) throw new Error("Not connected to the database.");
      const { data, error } = await supabase.functions.invoke("meta", { body });
      if (error) {
        const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(detail?.error ?? error.message);
      }
      return data as T;
    },
    [supabase],
  );

  const connect = useCallback(
    async (platform: "ig" | "fb") => {
      if (!brandId) return;
      try {
        const { url } = await meta<{ url: string }>({ action: "connect", platform, brandId, origin: window.location.origin });
        window.location.href = url;
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [meta, brandId],
  );

  const disconnect = useCallback(
    (id: string) => {
      setAccounts((list) => list.filter((a) => a.id !== id));
      if (supabase) check(supabase.from("social_accounts").delete().eq("id", id));
    },
    [supabase, check],
  );

  const syncNow = useCallback(async () => {
    if (!brandId) return;
    try {
      await meta({ action: "sync", brandId });
    } catch (e) {
      setError((e as Error).message);
    }
    setReloadKey((k) => k + 1);
  }, [meta, brandId]);

  /** Sends a post to Instagram/Facebook right now. Returns the error message, if any. */
  const publishNow = useCallback(
    async (postId: string) => {
      setPosts((list) => list.map((p) => (p.id === postId ? { ...p, publish_state: "publishing", publish_error: null } : p)));
      try {
        const { post } = await meta<{ post: SocialPost }>({ action: "publish", postId });
        setPosts((list) => list.map((p) => (p.id === postId ? normalizePost(post) : p)));
        window.dispatchEvent(new Event(OTHER_VIEWS));
        return null;
      } catch (e) {
        const msg = (e as Error).message;
        setPosts((list) => list.map((p) => (p.id === postId ? { ...p, publish_state: "failed", publish_error: msg } : p)));
        return msg;
      }
    },
    [meta],
  );

  const brand = brands.find((b) => b.id === brandId) ?? null;
  return {
    accounts,
    meta,
    connect,
    disconnect,
    syncNow,
    publishNow,
    brands,
    brand,
    setBrandId,
    saveBrand,
    removeBrand,
    posts,
    ideas,
    followers,
    covers,
    loaded: loaded && Boolean(brand),
    error,
    clearError: () => setError(null),
    savePost,
    updatePost,
    removePost,
    uploadCover,
    saveIdea,
    removeIdea,
    ideaToPost,
    logFollowers,
  };
}


/** Re-encodes an image as a JPEG, at most 1440 px wide (Instagram's size). */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.9));
}

function withoutId<T extends { id: string }>(row: T): Omit<T, "id"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, ...rest } = row;
  return rest;
}

export type SocialApi = ReturnType<typeof useSocialState>;
const Ctx = createContext<SocialApi | null>(null);

export function SocialProvider({ children }: { children: React.ReactNode }) {
  const api = useSocialState();
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSocial() {
  const api = useContext(Ctx);
  if (!api) throw new Error("useSocial needs SocialProvider");
  return api;
}
