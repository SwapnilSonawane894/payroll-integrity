// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "10.0.0.1" }),
}));
vi.mock("@/lib/config", () => ({
  getLoginThrottleConfig: () => ({ maxAttempts: 3, windowMs: 60_000, lockoutMs: 60_000 }),
}));
vi.mock("@/lib/erp", () => ({ fetchErpAsUser: vi.fn() }));
vi.mock("@/lib/session", () => ({ setSession: vi.fn() }));

import { loginAction } from "@/app/login/actions";
import { fetchErpAsUser } from "@/lib/erp";
import { loginThrottleStore } from "@/lib/loginThrottle";
import { setSession } from "@/lib/session";

function form(username: string, password: string): FormData {
  const data = new FormData();
  data.set("username", username);
  data.set("password", password);
  return data;
}

beforeEach(() => { loginThrottleStore.clear(); });

describe("loginAction roles", () => {
  it("drops unknown authorities and signs in with the roles that remain", async () => {
    vi.mocked(fetchErpAsUser).mockResolvedValue(Response.json({ username: "jane", roles: ["FACTOR_PASSWORD", "SUPERVISOR"] }));
    await expect(loginAction({}, form("jane", "pw"))).rejects.toThrow("REDIRECT:/ai-dashboard");
    expect(setSession).toHaveBeenCalledWith({ username: "jane", roles: ["SUPERVISOR"], password: "pw" });
  });

  it("fails only when no ADMIN or SUPERVISOR role remains", async () => {
    vi.mocked(fetchErpAsUser).mockResolvedValue(Response.json({ username: "jane", roles: ["FACTOR_PASSWORD"] }));
    const result = await loginAction({}, form("jane", "pw"));
    expect(result.error).toMatch(/no role/);
    expect(setSession).not.toHaveBeenCalled();
  });
});

describe("loginAction ERP starting", () => {
  it("reports erpStarting when the ERP cannot be reached", async () => {
    vi.mocked(fetchErpAsUser).mockRejectedValue(new Error("ECONNREFUSED"));
    expect((await loginAction({}, form("jane", "pw"))).erpStarting).toBe(true);
  });

  it("reports erpStarting for a 503 and does not count it as a failed sign-in", async () => {
    vi.mocked(fetchErpAsUser).mockImplementation(async () => new Response(null, { status: 503 }));
    for (let i = 0; i < 5; i += 1) {
      const result = await loginAction({}, form("jane", "pw"));
      expect(result.erpStarting).toBe(true);
    }
  });
});

describe("loginAction throttling", () => {
  it("blocks a username+IP pair after the configured failures without calling the ERP again", async () => {
    vi.mocked(fetchErpAsUser).mockImplementation(async () => new Response(null, { status: 401 }));
    for (let i = 0; i < 3; i += 1) {
      expect((await loginAction({}, form("jane", "bad"))).error).toMatch(/Sign-in failed/);
    }
    const blocked = await loginAction({}, form("jane", "bad"));
    expect(blocked.error).toMatch(/Too many/);
    expect(fetchErpAsUser).toHaveBeenCalledTimes(3);
  });
});
