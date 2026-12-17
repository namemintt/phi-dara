import type { NextRequest } from "next/server";
import { forwardSigned } from "@/lib/meta/server";

export function POST(request: NextRequest) {
  return forwardSigned(request, "data-deletion");
}
