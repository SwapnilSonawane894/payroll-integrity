// @vitest-environment node
import { describe, expect, it } from "vitest";
import { sealSession, unsealSession } from "@/lib/sessionCrypto";

describe("sealed sessions", () => {
  const secret = "test-only-session-secret-at-least-32-characters";

  it("encrypts and restores session data without exposing its contents", async () => {
    const session = { username: "demo-user", password: "demo-password", roles: ["ADMIN"] };
    const token = await sealSession(session, secret);

    expect(token).not.toContain("demo-user");
    expect(await unsealSession<typeof session>(token, secret)).toMatchObject(session);
  });

  it("rejects a short secret and a token sealed with another secret", async () => {
    await expect(sealSession({ username: "demo-user" }, "short")).rejects.toThrow(
      "SESSION_SECRET must be at least 32 characters.",
    );

    const token = await sealSession({ username: "demo-user" }, secret);
    await expect(unsealSession(token, `${secret}-different`)).rejects.toThrow();
  });
});
