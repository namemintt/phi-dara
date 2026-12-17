import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { googleConfigured } from "@/lib/google/server";

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.from("google_connections").select("google_email, can_write").maybeSingle();
  return NextResponse.json({ configured: googleConfigured, connected: Boolean(data), email: data?.google_email ?? null, canWrite: Boolean(data?.can_write) });
}
