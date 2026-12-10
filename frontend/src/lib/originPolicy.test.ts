import { describe, expect, it } from "vitest";
import { isSameSiteOrigin } from "@/lib/originPolicy";

const site = "https://payroll.example.test";

describe("isSameSiteOrigin", () => {
  it("accepts the configured origin and rejects any other", () => {
    expect(isSameSiteOrigin("https://payroll.example.test", null, site)).toBe(true);
    expect(isSameSiteOrigin("https://evil.example.test", "payroll.example.test", site)).toBe(false);
    expect(isSameSiteOrigin("http://payroll.example.test", null, site)).toBe(false);
    expect(isSameSiteOrigin("null", null, site)).toBe(false);
  });
  it("falls back to the Host header only when Origin is absent", () => {
    expect(isSameSiteOrigin(null, "payroll.example.test", site)).toBe(true);
    expect(isSameSiteOrigin(null, "evil.example.test", site)).toBe(false);
    expect(isSameSiteOrigin(null, null, site)).toBe(false);
  });
});
