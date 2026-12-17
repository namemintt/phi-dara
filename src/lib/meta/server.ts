import { NextResponse, type NextRequest } from "next/server";
import { supabaseUrl } from "@/lib/supabase/env";

/** The Supabase Edge Function that talks to Instagram and Facebook. */
export const metaFunctionUrl = () => `${supabaseUrl}/functions/v1/meta`;

/** Instagram/Facebook send the person back here; the function finishes the job and redirects. */
export function forwardCallback(request: NextRequest, action: "ig-callback" | "fb-callback") {
  const q = new URLSearchParams(request.nextUrl.searchParams);
  q.set("action", action);
  if (!q.get("code")) {
    return NextResponse.redirect(new URL("/social/feed?meta=cancelled", request.nextUrl.origin));
  }
  return NextResponse.redirect(`${metaFunctionUrl()}?${q}`);
}

/** Meta posts `signed_request` as a form; the function checks the signature and forgets the account. */
export async function forwardSigned(request: NextRequest, action: "deauthorize" | "data-deletion") {
  const formData = await request.formData().catch(() => null);
  const signed = formData?.get("signed_request");
  if (typeof signed !== "string") return NextResponse.json({ error: "signed_request missing" }, { status: 400 });
  const res = await fetch(metaFunctionUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, signed_request: signed }),
  });
  return NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
}
