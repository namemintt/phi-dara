import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_SCOPES, googleClientId, googleConfigured, redirectUri } from "@/lib/google/server";

// Starts "Connect Google Calendar": sends the person to Google's consent screen.
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!googleConfigured) return NextResponse.redirect(new URL("/settings?google=setup", origin));

  const state = crypto.randomUUID();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline", // gives a refresh token so events load without asking again
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set("g_state", state, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    maxAge: 600,
    path: "/api/google",
  });
  return res;
}
