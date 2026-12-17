import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The sign-in email links here. Supabase adds ?code=…, which we swap for a
// session cookie, then send the person on (Welcome sends finished profiles to Today).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/welcome", url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
