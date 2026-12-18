import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// /api/meta is called by Meta (and the Instagram/Facebook sign-in) without our session.
// /t/<token> is a trip's read-only view link, open to anyone who has it.
const PUBLIC_PATHS = ["/login", "/auth", "/api/meta", "/t/"];

// Keeps the Supabase session fresh and sends signed-out visitors to /login.
// Until Supabase keys are set, every page stays open so the UI can be built.
export async function proxy(request: NextRequest) {
  if (!supabaseConfigured) return NextResponse.next();

  // Supabase falls back to the Site URL ("/?code=…") when the callback URL
  // isn't on its redirect list. Hand the code to the callback anyway.
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/" && searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));
  const go = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    return NextResponse.redirect(url);
  };

  if (!user) return isPublic ? response : go("/login");
  if (path.startsWith("/auth") || path.startsWith("/api/meta") || path.startsWith("/t/")) return response;

  // Signed in: new accounts answer the welcome steps before anything else.
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", user.id)
    .single();
  const onboarded = Boolean(profile?.onboarded_at);
  if (!onboarded && path !== "/welcome") return go("/welcome");
  if (onboarded && (path === "/welcome" || path === "/login")) return go("/today");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|ico|jpg|jpeg|gif|webp)$).*)"],
};
