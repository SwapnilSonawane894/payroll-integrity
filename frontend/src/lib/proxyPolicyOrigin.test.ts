import { describe, expect, it } from "vitest";
import { isOriginAllowed } from "@/lib/proxyPolicy";

describe("proxy origin check", () => {
  const allowed = "http://localhost:3000";

  it("allows POST with matching Origin header", () => {
    expect(isOriginAllowed("http://localhost:3000", null, allowed)).toBe(true);
  });

  it("allows POST with matching Host when Origin is absent", () => {
    expect(isOriginAllowed(null, "localhost:3000", allowed)).toBe(true);
  });

  it("rejects mismatched Origin", () => {
    expect(isOriginAllowed("https://evil.example", null, allowed)).toBe(false);
  });

  it("rejects mismatched Host", () => {
    expect(isOriginAllowed(null, "evil.example", allowed)).toBe(false);
  });

  it("rejects when both are absent", () => {
    expect(isOriginAllowed(null, null, allowed)).toBe(false);
  });
});
