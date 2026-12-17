// Phi Dara ↔ Instagram / Facebook.
//
// One function, several actions:
//   POST {action:"connect", platform, brandId, origin}   (user JWT) → {url}
//   GET  ?action=ig-callback|fb-callback&code&state         (from the app's /api/meta/* routes)
//   POST {action:"pages"}                                    (user JWT) → Pages waiting to be picked
//   POST {action:"pick", pageId}                             (user JWT)
//   POST {action:"publish", postId}                          (user JWT) → post now
//   POST {action:"sync", brandId}                            (user JWT) → refresh numbers now
//   POST {action:"run"}                                      (cron, x-cron-key) → due posts + stale syncs
//   POST {action:"deauthorize"|"data-deletion", signed_request, app}  (forwarded from Meta)
//
// Secrets: INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, META_APP_ID, META_APP_SECRET,
// META_FB_CONFIG_ID. The cron key lives in private.settings (migration 0012). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come built in.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const V = "v24.0";
const IG = `https://graph.instagram.com/${V}`;
const FB = `https://graph.facebook.com/${V}`;
const ORIGINS = ["https://phi-dara.vercel.app", "http://localhost:3000", "http://localhost:3123"];
const env = (k: string) => Deno.env.get(k) ?? "";
const TZ = "Asia/Bangkok";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const redirect = (url: string) => new Response(null, { status: 302, headers: { Location: url } });

const admin = (): SupabaseClient =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// ---------- small helpers ----------

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hmac(key: string, data: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** state = payload.signature, signed with the service key so nobody can forge a brand link. */
async function signState(payload: Record<string, unknown>) {
  const body = b64url(enc.encode(JSON.stringify({ ...payload, t: Date.now() })));
  return `${body}.${b64url(await hmac(env("SUPABASE_SERVICE_ROLE_KEY"), body))}`;
}
async function readState(state: string): Promise<{ u: string; b: string; o: string; t: number } | null> {
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;
  if (!same(fromB64url(sig), await hmac(env("SUPABASE_SERVICE_ROLE_KEY"), body))) return null;
  const p = JSON.parse(new TextDecoder().decode(fromB64url(body)));
  if (Date.now() - p.t > 30 * 60 * 1000) return null;
  return p;
}

async function userFrom(req: Request, db: SupabaseClient) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt);
  return data.user ?? null;
}

async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const text = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }
  if (!res.ok || body?.error) {
    const msg = body?.error?.error_user_msg ?? body?.error?.message ?? body?.error_message ?? `HTTP ${res.status}`;
    throw new Error(String(msg).slice(0, 300));
  }
  return body;
}
const form = (o: Record<string, string>) => ({ method: "POST", body: new URLSearchParams(o) });

/** "2026-12-17" in Bangkok for an ISO time. */
const localDate = (iso: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const localTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

// ---------- connect ----------

async function connect(req: Request, db: SupabaseClient, body: any) {
  const user = await userFrom(req, db);
  if (!user) return json({ error: "Sign in first." }, 401);
  const origin = ORIGINS.includes(body.origin) ? body.origin : ORIGINS[0];
  const { data: brand } = await db.from("social_brands").select("id").eq("id", body.brandId).eq("user_id", user.id).maybeSingle();
  if (!brand) return json({ error: "Brand not found." }, 404);
  const state = await signState({ u: user.id, b: brand.id, o: origin });
  if (body.platform === "ig") {
    if (!env("INSTAGRAM_APP_ID")) return json({ error: "Instagram isn't set up yet (INSTAGRAM_APP_ID missing)." }, 503);
    const q = new URLSearchParams({
      client_id: env("INSTAGRAM_APP_ID"),
      redirect_uri: `${origin}/api/meta/instagram/callback`,
      response_type: "code",
      scope: "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights",
      state,
    });
    return json({ url: `https://www.instagram.com/oauth/authorize?${q}` });
  }
  if (body.platform === "fb") {
    if (!env("META_APP_ID") || !env("META_FB_CONFIG_ID")) return json({ error: "Facebook isn't set up yet (META_APP_ID or META_FB_CONFIG_ID missing)." }, 503);
    const q = new URLSearchParams({
      client_id: env("META_APP_ID"),
      redirect_uri: `${origin}/api/meta/facebook/callback`,
      config_id: env("META_FB_CONFIG_ID"),
      response_type: "code",
      state,
    });
    return json({ url: `https://www.facebook.com/${V}/dialog/oauth?${q}` });
  }
  return json({ error: "Unknown platform." }, 400);
}

async function igCallback(db: SupabaseClient, url: URL) {
  const st = await readState(url.searchParams.get("state") ?? "");
  const back = (q: string) => redirect(`${st?.o ?? ORIGINS[0]}/social/feed?${q}`);
  if (!st) return back("meta=expired");
  const code = url.searchParams.get("code");
  if (!code) return back("meta=cancelled");
  try {
    const short = await call("https://api.instagram.com/oauth/access_token", form({
      client_id: env("INSTAGRAM_APP_ID"),
      client_secret: env("INSTAGRAM_APP_SECRET"),
      grant_type: "authorization_code",
      redirect_uri: `${st.o}/api/meta/instagram/callback`,
      code: code.replace(/#_$/, ""),
    }));
    const shortToken = short.access_token ?? short.data?.[0]?.access_token;
    const long = await call(`https://graph.instagram.com/access_token?${new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: env("INSTAGRAM_APP_SECRET"),
      access_token: shortToken,
    })}`);
    const me = await call(`${IG}/me?fields=user_id,username,name,profile_picture_url&access_token=${long.access_token}`);
    const { error } = await db.from("social_accounts").upsert(
      {
        user_id: st.u,
        brand_id: st.b,
        platform: "ig",
        external_id: String(me.user_id ?? me.id),
        owner_external_id: String(me.user_id ?? me.id),
        username: me.username ?? null,
        name: me.name ?? null,
        picture_url: me.profile_picture_url ?? null,
        access_token: long.access_token,
        token_expires_at: new Date(Date.now() + (long.expires_in ?? 5184000) * 1000).toISOString(),
        connected_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: "brand_id,platform" },
    );
    if (error) throw new Error(error.message);
    await syncBrand(db, st.b).catch(() => {});
    return back("meta=ig-connected");
  } catch (e) {
    return back(`meta=error&why=${encodeURIComponent((e as Error).message)}`);
  }
}

async function fbCallback(db: SupabaseClient, url: URL) {
  const st = await readState(url.searchParams.get("state") ?? "");
  const back = (path: string) => redirect(`${st?.o ?? ORIGINS[0]}${path}`);
  if (!st) return back("/social/feed?meta=expired");
  const code = url.searchParams.get("code");
  if (!code) return back("/social/feed?meta=cancelled");
  try {
    const short = await call(`${FB}/oauth/access_token?${new URLSearchParams({
      client_id: env("META_APP_ID"),
      client_secret: env("META_APP_SECRET"),
      redirect_uri: `${st.o}/api/meta/facebook/callback`,
      code,
    })}`);
    const long = await call(`${FB}/oauth/access_token?${new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: env("META_APP_ID"),
      client_secret: env("META_APP_SECRET"),
      fb_exchange_token: short.access_token,
    })}`);
    const me = await call(`${FB}/me?fields=id&access_token=${long.access_token}`);
    const pages = await call(`${FB}/me/accounts?fields=id,name,access_token,picture{url}&limit=100&access_token=${long.access_token}`);
    const list = (pages.data ?? []).map((p: any) => ({ id: p.id, name: p.name, token: p.access_token, picture: p.picture?.data?.url ?? null }));
    if (list.length === 0) return back("/social/feed?meta=no-pages");
    if (list.length === 1) {
      await savePage(db, st.u, st.b, me.id, list[0]);
      return back("/social/feed?meta=fb-connected");
    }
    await db.from("social_fb_pending").upsert({ user_id: st.u, brand_id: st.b, owner_external_id: me.id, pages: list, created_at: new Date().toISOString() });
    return back("/social/feed?meta=pick-page");
  } catch (e) {
    return back(`/social/feed?meta=error&why=${encodeURIComponent((e as Error).message)}`);
  }
}

async function savePage(db: SupabaseClient, userId: string, brandId: string, owner: string, page: { id: string; name: string; token: string; picture: string | null }) {
  const { error } = await db.from("social_accounts").upsert(
    {
      user_id: userId,
      brand_id: brandId,
      platform: "fb",
      external_id: page.id,
      owner_external_id: owner,
      username: null,
      name: page.name,
      picture_url: page.picture,
      access_token: page.token, // Page tokens from a long-lived user token don't expire.
      token_expires_at: null,
      connected_at: new Date().toISOString(),
      last_error: null,
    },
    { onConflict: "brand_id,platform" },
  );
  if (error) throw new Error(error.message);
  await syncBrand(db, brandId).catch(() => {});
}

async function pendingPages(req: Request, db: SupabaseClient) {
  const user = await userFrom(req, db);
  if (!user) return json({ error: "Sign in first." }, 401);
  const { data } = await db.from("social_fb_pending").select("brand_id, pages, created_at").eq("user_id", user.id).maybeSingle();
  if (!data) return json({ pages: [] });
  return json({ brandId: data.brand_id, pages: (data.pages as any[]).map((p) => ({ id: p.id, name: p.name, picture: p.picture })) });
}

async function pickPage(req: Request, db: SupabaseClient, body: any) {
  const user = await userFrom(req, db);
  if (!user) return json({ error: "Sign in first." }, 401);
  const { data } = await db.from("social_fb_pending").select("*").eq("user_id", user.id).maybeSingle();
  const page = (data?.pages as any[] | undefined)?.find((p) => p.id === body.pageId);
  if (!data || !page) return json({ error: "That Page isn't waiting to be linked any more. Connect Facebook again." }, 404);
  await savePage(db, user.id, data.brand_id, data.owner_external_id, page);
  await db.from("social_fb_pending").delete().eq("user_id", user.id);
  return json({ ok: true });
}

// ---------- publishing ----------

async function publishOne(db: SupabaseClient, postId: string, userId?: string) {
  let q = db.from("social_posts").select("*").eq("id", postId);
  if (userId) q = q.eq("user_id", userId);
  const { data: post } = await q.maybeSingle();
  if (!post) throw new Error("Post not found.");
  if (post.status === "posted" && post.external_id) return post;
  // Claim it, so the cron and a "Post now" click can't both send it.
  const { data: claimed } = await db
    .from("social_posts")
    .update({ publish_state: "publishing", publish_error: null })
    .eq("id", postId)
    .or("publish_state.is.null,publish_state.eq.queued,publish_state.eq.failed")
    .select("id");
  if (!claimed?.length) throw new Error("This post is already being sent.");

  try {
    const { data: acct } = await db.from("social_accounts").select("*").eq("brand_id", post.brand_id).eq("platform", post.platform).maybeSingle();
    if (!acct) throw new Error(`Connect ${post.platform === "ig" ? "Instagram" : "Facebook"} for this brand first.`);
    const text = [post.caption, post.hashtags].filter(Boolean).join("\n\n");
    let image: string | null = null;
    if (post.cover_path) {
      const { data } = await db.storage.from("social-covers").createSignedUrl(post.cover_path, 60 * 60);
      image = data?.signedUrl ?? null;
    }
    let externalId: string;
    let permalink: string | null = null;

    if (post.platform === "ig") {
      if (!["post", "story"].includes(post.format)) throw new Error("Reels, videos and carousels can't be sent from Phi Dara yet. Post this one in the Instagram app.");
      if (!image) throw new Error("Instagram needs an image. Add a cover image first.");
      const params: Record<string, string> = { image_url: image, access_token: acct.access_token };
      if (post.format === "story") params.media_type = "STORIES";
      else if (text) params.caption = text;
      const container = await call(`${IG}/${acct.external_id}/media`, form(params));
      for (let i = 0; i < 10; i++) {
        const s = await call(`${IG}/${container.id}?fields=status_code&access_token=${acct.access_token}`);
        if (s.status_code === "FINISHED") break;
        if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error("Instagram couldn't use the image. Try a JPEG under 8 MB.");
        await new Promise((r) => setTimeout(r, 2000));
      }
      const done = await call(`${IG}/${acct.external_id}/media_publish`, form({ creation_id: container.id, access_token: acct.access_token }));
      externalId = done.id;
      permalink = (await call(`${IG}/${externalId}?fields=permalink&access_token=${acct.access_token}`).catch(() => ({}))).permalink ?? null;
    } else if (post.platform === "fb") {
      if (post.format !== "post") throw new Error("Only regular posts can be sent to Facebook from Phi Dara for now.");
      const done = image
        ? await call(`${FB}/${acct.external_id}/photos`, form({ url: image, ...(text ? { message: text } : {}), access_token: acct.access_token }))
        : await call(`${FB}/${acct.external_id}/feed`, form({ message: text || post.title, access_token: acct.access_token }));
      externalId = done.post_id ?? done.id;
      permalink = (await call(`${FB}/${externalId}?fields=permalink_url&access_token=${acct.access_token}`).catch(() => ({}))).permalink_url ?? null;
    } else {
      throw new Error("Only Instagram and Facebook can be posted from Phi Dara for now.");
    }

    const now = new Date().toISOString();
    const { data: saved } = await db
      .from("social_posts")
      .update({
        status: "posted",
        posted_at: now,
        external_id: externalId,
        post_url: permalink ?? post.post_url,
        publish_state: "published",
        publish_error: null,
        date: post.date ?? localDate(now),
      })
      .eq("id", postId)
      .select("*")
      .single();
    return saved;
  } catch (e) {
    await db.from("social_posts").update({ publish_state: "failed", publish_error: (e as Error).message.slice(0, 500) }).eq("id", postId);
    throw e;
  }
}

// ---------- numbers ----------

const FORMAT_FROM_IG: Record<string, string> = { IMAGE: "post", CAROUSEL_ALBUM: "carousel", VIDEO: "video" };

async function syncBrand(db: SupabaseClient, brandId: string) {
  const { data: accounts } = await db.from("social_accounts").select("*").eq("brand_id", brandId);
  for (const acct of accounts ?? []) {
    try {
      if (acct.platform === "ig") await syncIg(db, acct);
      else await syncFb(db, acct);
      await db.from("social_accounts").update({ last_synced_at: new Date().toISOString(), last_error: null }).eq("id", acct.id);
    } catch (e) {
      await db.from("social_accounts").update({ last_synced_at: new Date().toISOString(), last_error: (e as Error).message.slice(0, 300) }).eq("id", acct.id);
    }
  }
}

async function upsertFollowers(db: SupabaseClient, acct: any, platform: string, followers: number | undefined) {
  if (typeof followers !== "number") return;
  await db.from("social_followers").upsert(
    { user_id: acct.user_id, brand_id: acct.brand_id, platform, date: localDate(new Date()), followers },
    { onConflict: "brand_id,platform,date" },
  );
}

/** Matches a live post to ours by id, or adds it so the feed shows what's really there. */
async function mergePost(db: SupabaseClient, acct: any, platform: string, live: { id: string; title: string; when: string; format: string; url: string | null; image: string | null; numbers: Record<string, number | null> }) {
  const { data: mine } = await db.from("social_posts").select("id").eq("brand_id", acct.brand_id).eq("platform", platform).eq("external_id", live.id).maybeSingle();
  const numbers = Object.fromEntries(Object.entries(live.numbers).filter(([, v]) => v !== null && v !== undefined));
  if (mine) {
    await db.from("social_posts").update({ ...numbers, image_url: live.image, post_url: live.url }).eq("id", mine.id);
    return;
  }
  await db.from("social_posts").insert({
    user_id: acct.user_id,
    brand_id: acct.brand_id,
    title: live.title.slice(0, 120) || "Untitled post",
    platform,
    format: live.format,
    status: "posted",
    date: localDate(live.when),
    time: localTime(live.when),
    post_url: live.url,
    image_url: live.image,
    external_id: live.id,
    posted_at: live.when,
    publish_state: "published",
    checklist: [],
    ...numbers,
  });
}

const titleFrom = (caption: string | undefined, fallback: string) =>
  (caption ?? "").split("\n").map((s) => s.trim()).find((s) => s && !s.startsWith("#")) ?? fallback;

async function syncIg(db: SupabaseClient, acct: any) {
  // Long-lived tokens last 60 days; refresh well before that.
  if (acct.token_expires_at && new Date(acct.token_expires_at).getTime() - Date.now() < 15 * 86400e3) {
    const r = await call(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${acct.access_token}`);
    acct.access_token = r.access_token;
    await db.from("social_accounts").update({ access_token: r.access_token, token_expires_at: new Date(Date.now() + r.expires_in * 1000).toISOString() }).eq("id", acct.id);
  }
  const t = acct.access_token;
  const me = await call(`${IG}/me?fields=user_id,username,name,profile_picture_url,followers_count&access_token=${t}`);
  await db.from("social_accounts").update({ username: me.username ?? acct.username, name: me.name ?? acct.name, picture_url: me.profile_picture_url ?? acct.picture_url }).eq("id", acct.id);
  await upsertFollowers(db, acct, "ig", me.followers_count);

  const media = await call(`${IG}/me/media?fields=id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count,thumbnail_url,media_url&limit=30&access_token=${t}`);
  for (const m of media.data ?? []) {
    const numbers: Record<string, number | null> = { likes: m.like_count ?? null, comments: m.comments_count ?? null };
    const insights = await call(`${IG}/${m.id}/insights?metric=reach,saved,shares&access_token=${t}`).catch(() => null);
    for (const row of insights?.data ?? []) {
      const v = row.values?.[0]?.value ?? row.total_value?.value ?? null;
      if (row.name === "reach") numbers.reach = v;
      if (row.name === "saved") numbers.saves = v;
      if (row.name === "shares") numbers.shares = v;
    }
    await mergePost(db, acct, "ig", {
      id: m.id,
      title: titleFrom(m.caption, "Instagram post"),
      when: m.timestamp,
      format: m.media_product_type === "REELS" ? "reel" : (FORMAT_FROM_IG[m.media_type] ?? "post"),
      url: m.permalink ?? null,
      image: m.thumbnail_url ?? m.media_url ?? null,
      numbers,
    });
  }
}

async function syncFb(db: SupabaseClient, acct: any) {
  const t = acct.access_token;
  const page = await call(`${FB}/${acct.external_id}?fields=name,followers_count,fan_count,picture{url}&access_token=${t}`);
  await db.from("social_accounts").update({ name: page.name ?? acct.name, picture_url: page.picture?.data?.url ?? acct.picture_url }).eq("id", acct.id);
  await upsertFollowers(db, acct, "fb", page.followers_count ?? page.fan_count);
  const posts = await call(
    `${FB}/${acct.external_id}/posts?fields=id,message,created_time,permalink_url,full_picture,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)&limit=30&access_token=${t}`,
  );
  for (const p of posts.data ?? []) {
    await mergePost(db, acct, "fb", {
      id: p.id,
      title: titleFrom(p.message, "Facebook post"),
      when: p.created_time,
      format: "post",
      url: p.permalink_url ?? null,
      image: p.full_picture ?? null,
      numbers: {
        likes: p.reactions?.summary?.total_count ?? null,
        comments: p.comments?.summary?.total_count ?? null,
        shares: p.shares?.count ?? null,
      },
    });
  }
}

// ---------- Meta's deauthorize / data deletion ----------

async function parseSigned(signed: string) {
  const [sig, payload] = (signed ?? "").split(".");
  if (!sig || !payload) return null;
  for (const secret of [env("INSTAGRAM_APP_SECRET"), env("META_APP_SECRET")].filter(Boolean)) {
    if (same(fromB64url(sig), await hmac(secret, payload))) return JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  }
  return null;
}

async function forget(db: SupabaseClient, body: any, deletion: boolean) {
  const data = await parseSigned(body.signed_request);
  if (!data?.user_id) return json({ error: "Bad signed_request." }, 400);
  await db.from("social_accounts").delete().eq("owner_external_id", String(data.user_id));
  await db.from("social_fb_pending").delete().eq("owner_external_id", String(data.user_id));
  if (!deletion) return json({ ok: true });
  const code = crypto.randomUUID().slice(0, 8);
  return json({ url: `${ORIGINS[0]}/social/feed?deleted=${code}`, confirmation_code: code });
}

// ---------- entry ----------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = admin();
  const url = new URL(req.url);
  try {
    if (req.method === "GET") {
      const action = url.searchParams.get("action");
      if (action === "ig-callback") return await igCallback(db, url);
      if (action === "fb-callback") return await fbCallback(db, url);
      return json({ error: "Unknown action." }, 400);
    }
    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case "connect":
        return await connect(req, db, body);
      case "pages":
        return await pendingPages(req, db);
      case "pick":
        return await pickPage(req, db, body);
      case "publish": {
        const user = await userFrom(req, db);
        if (!user) return json({ error: "Sign in first." }, 401);
        try {
          return json({ post: await publishOne(db, body.postId, user.id) });
        } catch (e) {
          return json({ error: (e as Error).message }, 400);
        }
      }
      case "sync": {
        const user = await userFrom(req, db);
        if (!user) return json({ error: "Sign in first." }, 401);
        const { data: brand } = await db.from("social_brands").select("id").eq("id", body.brandId).eq("user_id", user.id).maybeSingle();
        if (!brand) return json({ error: "Brand not found." }, 404);
        await syncBrand(db, brand.id);
        return json({ ok: true });
      }
      case "run": {
        const key = req.headers.get("x-cron-key");
        const { data: okKey } = key ? await db.rpc("meta_cron_key_ok", { k: key }) : { data: false };
        if (okKey !== true) return json({ error: "Not allowed." }, 403);
        const { data: due } = await db.from("social_posts").select("id").eq("publish_state", "queued").lte("publish_at", new Date().toISOString()).limit(20);
        let sent = 0;
        for (const p of due ?? []) {
          try {
            await publishOne(db, p.id);
            sent++;
          } catch {
            /* the error is saved on the post */
          }
        }
        // Numbers: each linked brand about every 6 hours, a few per run.
        const stale = new Date(Date.now() - 6 * 3600e3).toISOString();
        const { data: accts } = await db.from("social_accounts").select("brand_id, last_synced_at").or(`last_synced_at.is.null,last_synced_at.lt.${stale}`).limit(5);
        const brands = [...new Set((accts ?? []).map((a) => a.brand_id))];
        for (const b of brands) await syncBrand(db, b);
        return json({ sent, synced: brands.length });
      }
      case "deauthorize":
        return await forget(db, body, false);
      case "data-deletion":
        return await forget(db, body, true);
      default:
        return json({ error: "Unknown action." }, 400);
    }
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
