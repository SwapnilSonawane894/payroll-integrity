import "server-only";

import { NextRequest } from "next/server";
import { getServerConfig } from "@/lib/config";
import { basicAuthorization } from "@/lib/erp";
import { isSameSiteOrigin } from "@/lib/originPolicy";
import { getSession } from "@/lib/session";
import { isAllowedErpMethod, isAllowedErpPath } from "@/lib/proxyPolicy";

function jsonError(status: number, code: string, message: string): Response {
  return Response.json(
    { code, message, details: [] },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function proxyErpRequest(
  request: NextRequest,
  pathSegments: string[],
): Promise<Response> {
  const method = request.method.toUpperCase();
  const path = `/${pathSegments.join("/")}`;
  if (!isAllowedErpMethod(method)) {
    return jsonError(405, "METHOD_NOT_ALLOWED", "Only GET and POST are allowed.");
  }
  if (!isAllowedErpPath(path)) {
    return jsonError(404, "NOT_FOUND", "ERP route is not allowed.");
  }

  if (method === "POST") {
    let siteOrigin: string;
    try {
      siteOrigin = getServerConfig().siteOrigin;
    } catch {
      return jsonError(500, "SERVER_MISCONFIGURED", "The server configuration is incomplete.");
    }
    if (!isSameSiteOrigin(request.headers.get("origin"), request.headers.get("host"), siteOrigin)) {
      return jsonError(403, "FORBIDDEN_ORIGIN", "Cross-site requests are not allowed.");
    }
  }

  const session = await getSession();
  if (!session) {
    return jsonError(401, "UNAUTHENTICATED", "Sign in is required.");
  }

  try {
    const { erpBaseUrl, requestTimeoutMs } = getServerConfig();
    const target = new URL(path, erpBaseUrl);
    target.search = request.nextUrl.search;
    const headers = new Headers({
      Accept: "application/json",
      Authorization: basicAuthorization(session.username, session.password),
    });
    const contentType = request.headers.get("content-type");
    if (method === "POST" && contentType) {
      headers.set("Content-Type", contentType);
    }
    const body = method === "POST" ? await request.arrayBuffer() : undefined;
    const upstream = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
    });
    const upstreamContentType = upstream.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("Content-Type", upstreamContentType);
    }
    const responseBody =
      upstream.status === 204 ? null : await upstream.arrayBuffer();
    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return jsonError(502, "ERP_UNAVAILABLE", "The ERP service is unavailable.");
  }
}
