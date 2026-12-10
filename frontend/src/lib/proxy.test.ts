// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config", () => ({
  getServerConfig: () => ({ erpBaseUrl: "http://erp.test", requestTimeoutMs: 1000, siteOrigin: "http://localhost:3000" }),
}));
vi.mock("@/lib/session", () => ({
  getSession: async () => ({ username: "u", password: "p", roles: ["ADMIN"] }),
}));

import { proxyErpRequest } from "@/lib/proxy";

function post(origin: string | null) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (origin) headers.origin = origin;
  return new NextRequest("http://localhost:3000/api/erp/api/devices", { method: "POST", headers, body: "{}" });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("ERP proxy origin check", () => {
  it("rejects a POST from a foreign origin before contacting the ERP", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const response = await proxyErpRequest(post("http://evil.test"), ["api", "devices"]);
    expect(response.status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("forwards a POST from the configured origin with the Basic header", async () => {
    const upstream = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", upstream);
    const response = await proxyErpRequest(post("http://localhost:3000"), ["api", "devices"]);
    expect(response.status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(1);
    const init = upstream.mock.calls[0][1] as RequestInit;
    expect((init.headers as Headers).get("Authorization")).toMatch(/^Basic /);
  });

  it("does not apply the origin check to GET", async () => {
    const upstream = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", upstream);
    const request = new NextRequest("http://localhost:3000/api/erp/api/devices", { method: "GET" });
    expect((await proxyErpRequest(request, ["api", "devices"])).status).toBe(200);
  });
});
