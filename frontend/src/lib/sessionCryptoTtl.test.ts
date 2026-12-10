// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { sealSession, unsealSession } from "@/lib/sessionCrypto";

const secret = "test-only-session-secret-at-least-32-characters";

afterEach(() => { vi.useRealTimers(); });

describe("sealed session lifetime", () => {
  it("rejects a token after the requested ttl has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const token = await sealSession({ username: "demo-user" }, secret, 60);
    expect(await unsealSession<{ username: string }>(token, secret)).toMatchObject({ username: "demo-user" });
    vi.setSystemTime(new Date("2026-01-01T00:01:05Z"));
    await expect(unsealSession(token, secret)).rejects.toThrow();
  });
});
