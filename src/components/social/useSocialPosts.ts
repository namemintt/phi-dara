"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useProfile } from "../ProfileProvider";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { OTHER_VIEWS, SOCIAL_CHANGED } from "@/lib/events";
import type { DateKey } from "@/lib/dates";
import { BRAND_COLUMNS, POST_COLUMNS, byDateTime, normalizeBrand, normalizePost, type Brand, type SocialPost } from "@/lib/social";

/**
 * Posts of every brand dated between `from` and `to`, for Today, Calendar
 * and the bell. Empty when the Social section is off.
 */
export function useSocialPosts(from: DateKey, to: DateKey) {
  const profile = useProfile();
  const on = !profile || profile.sections.includes("social");
  const supabase = useMemo(() => (supabaseConfigured && on ? createClient() : null), [on]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener(SOCIAL_CHANGED, reload);
    window.addEventListener(OTHER_VIEWS, reload);
    return () => {
      window.removeEventListener(SOCIAL_CHANGED, reload);
      window.removeEventListener(OTHER_VIEWS, reload);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    Promise.all([
      supabase.from("social_posts").select(POST_COLUMNS).gte("date", from).lte("date", to).order("date"),
      supabase.from("social_brands").select(BRAND_COLUMNS).order("sort_order"),
    ]).then(([p, b]) => {
      if (cancelled || p.error || b.error) return;
      setPosts(((p.data ?? []) as SocialPost[]).map(normalizePost).filter((x) => x.date && x.date >= from && x.date <= to).sort(byDateTime));
      setBrands(((b.data ?? []) as Brand[]).map(normalizeBrand));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [supabase, from, to, reloadKey]);

  const markPosted = useCallback(
    (post: SocialPost) => {
      setPosts((list) => list.map((p) => (p.id === post.id ? { ...p, status: "posted" } : p)));
      supabase
        ?.from("social_posts")
        .update({ status: "posted", posted_at: new Date().toISOString() })
        .eq("id", post.id)
        .then(({ error }) => !error && window.dispatchEvent(new Event(OTHER_VIEWS)));
    },
    [supabase],
  );

  const brandOf = (p: SocialPost) => brands.find((b) => b.id === p.brand_id);
  // Bare ideas aren't plans yet.
  const planned = on ? posts.filter((p) => p.status !== "idea") : [];
  return { on, loaded, posts: planned, brands, brandOf, markPosted, manyBrands: brands.filter((b) => !b.archived_at).length > 1 };
}
