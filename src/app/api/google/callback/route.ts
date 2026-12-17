import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GOOGLE_WRITE_SCOPE } from "@/lib/google/push";
import { GOOGLE_SCOPES, emailFromIdToken, exchangeCode } from "@/lib/google/server";

// Google sends the person back here with ?code=… after they allow access.
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/settings?google=${result}#google`, origin));
    res.cookies.delete({ name: "g_state", path: "/api/google" });
    return res;
  };

  const state = searchParams.get("state");
  if (!state || state !== request.cookies.get("g_state")?.value) return back("error");
  if (searchParams.get("error")) return back("cancelled");
  const code = searchParams.get("code");
  if (!code) return back("error");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login", origin));

  const tokens = await exchangeCode(code, origin);
  if (tokens.error || !tokens.access_token) return back("error");
  const granted = (tokens as { scope?: string }).scope?.split(" ") ?? [];
  if (!granted.includes(GOOGLE_SCOPES[2])) return back("noscope");
  if (!tokens.refresh_token) return back("error");

  const { error } = await supabase.from("google_connections").upsert({
    user_id: auth.user.id,
    google_email: emailFromIdToken(tokens.id_token),
    refresh_token: tokens.refresh_token,
    access_token: tokens.access_token,
    access_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    connected_at: new Date().toISOString(),
    can_write: granted.includes(GOOGLE_WRITE_SCOPE),
  });
  return back(error ? "error" : "connected");
}
