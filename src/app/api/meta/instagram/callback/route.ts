import type { NextRequest } from "next/server";
import { forwardCallback } from "@/lib/meta/server";

export function GET(request: NextRequest) {
  return forwardCallback(request, "ig-callback");
}
