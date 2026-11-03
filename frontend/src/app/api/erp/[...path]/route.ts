import type { NextRequest } from "next/server";
import { proxyErpRequest } from "@/lib/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

async function forward(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const { path } = await context.params;
  return proxyErpRequest(request, path);
}

export const GET = forward;
export const POST = forward;

export async function PUT(): Promise<Response> {
  return Response.json(
    { code: "METHOD_NOT_ALLOWED", message: "Only GET and POST are allowed.", details: [] },
    { status: 405, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(): Promise<Response> {
  return PUT();
}

export async function DELETE(): Promise<Response> {
  return PUT();
}
