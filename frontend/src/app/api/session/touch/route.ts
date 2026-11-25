import type { NextRequest } from "next/server";
import { getServerConfig } from "@/lib/config";
import { isSameSiteOrigin } from "@/lib/originPolicy";
import { touchSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ code, message, details: [] }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest): Promise<Response> {
  let siteOrigin: string;
  try {
    siteOrigin = getServerConfig().siteOrigin;
  } catch {
    return jsonError(500, "SERVER_MISCONFIGURED", "The server configuration is incomplete.");
  }
  if (!isSameSiteOrigin(request.headers.get("origin"), request.headers.get("host"), siteOrigin)) {
    return jsonError(403, "FORBIDDEN_ORIGIN", "Cross-site requests are not allowed.");
  }
  const live = await touchSession();
  if (!live) return jsonError(401, "UNAUTHENTICATED", "Sign in is required.");
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
