import type { SupabaseClient } from "@supabase/supabase-js";

export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"];

export const googleClientId = process.env.GOOGLE_CLIENT_ID ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
export const googleConfigured = Boolean(googleClientId && googleClientSecret);

export const redirectUri = (origin: string) => `${origin}/api/google/callback`;

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  error?: string;
};

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: googleClientId, client_secret: googleClientSecret, ...params }),
    cache: "no-store",
  });
  const body = (await res.json()) as TokenResponse;
  if (!res.ok) return { ...body, error: body.error ?? `http_${res.status}` };
  return body;
}

export const exchangeCode = (code: string, origin: string) =>
  tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });

/** The email inside Google's ID token (it came straight from Google over TLS). */
export function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export type Connection = {
  user_id: string;
  google_email: string | null;
  refresh_token: string;
  access_token: string | null;
  access_expires_at: string | null;
  can_write?: boolean;
  write_calendar_id?: string | null;
};

export const CONNECTION_COLUMNS =
  "user_id, google_email, refresh_token, access_token, access_expires_at, can_write, write_calendar_id";

/** A working access token, refreshed when it is about to expire. "revoked" means reconnect. */
export async function accessTokenFor(supabase: SupabaseClient, c: Connection): Promise<string | "revoked" | null> {
  const fresh = c.access_token && c.access_expires_at && new Date(c.access_expires_at).getTime() - Date.now() > 60_000;
  if (fresh) return c.access_token;
  const t = await tokenRequest({ refresh_token: c.refresh_token, grant_type: "refresh_token" });
  if (t.error === "invalid_grant") return "revoked";
  if (t.error || !t.access_token) return null;
  await supabase
    .from("google_connections")
    .update({
      access_token: t.access_token,
      access_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
    })
    .eq("user_id", c.user_id);
  return t.access_token;
}

export async function revoke(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
    cache: "no-store",
  }).catch(() => {});
}
