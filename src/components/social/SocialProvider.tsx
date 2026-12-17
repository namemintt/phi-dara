"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { OTHER_VIEWS, SOCIAL_CHANGED, notifySocialChanged } from "@/lib/events";
import {
  BRAND_COLUMNS,
  FOLLOWER_COLUMNS,
  IDEA_COLUMNS,
  POST_COLUMNS,
  normalizeBrand,
  normalizeIdea,
  normalizePost,
  type Brand,
  type FollowerLog,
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
    ]).then(([p, i, f]) => {
      if (cancelled) return;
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
  useEffect(() => {
    if (!supabase) return;
    const missing = coverPaths.filter((p) => !covers.has(p));
    if (!missing.length) return;
    let cancelled = false;
    supabase.storage
      .from(COVER_BUCKET)
      .createSignedUrls(missing, 60 * 60)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setCovers((m) => {
          const next = new Map(m);
          for (const d of data) if (d.path && d.signedUrl) next.set(d.path, d.signedUrl);
          return next;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, coverPaths, covers]);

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
      if (!supabase) return;
      const ok = exists
        ? await check(supabase.from("social_posts").update(withoutId(post)).eq("id", post.id))
        : await check(supabase.from("social_posts").insert(post));
      if (ok) window.dispatchEvent(new Event(OTHER_VIEWS));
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
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
      const path = `${uid}/${post.id}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from(COVER_BUCKET).upload(path, file, { contentType: file.type, upsert: true });
      if (error) {
        setError(error.message);
        return null;
      }
      setCovers((m) => new Map(m).set(path, URL.createObjectURL(file)));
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

  const brand = brands.find((b) => b.id === brandId) ?? null;
  return {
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
