export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness only: no authentication, no ERP call, no configuration values. */
export async function GET(): Promise<Response> {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
