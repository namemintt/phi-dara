import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { revoke } from "@/lib/google/server";

// Removes the link and tells Google to forget the permission.
export async function POST() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "signed out" }, { status: 401 });
  const { data } = await supabase.from("google_connections").select("refresh_token").maybeSingle();
  if (data?.refresh_token) await revoke(data.refresh_token);
  const { error } = await supabase.from("google_connections").delete().eq("user_id", auth.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
