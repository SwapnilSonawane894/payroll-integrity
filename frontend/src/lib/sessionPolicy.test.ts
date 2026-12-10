import { describe, expect, it } from "vitest";
import { isSessionLive, remainingAbsoluteSeconds } from "@/lib/sessionPolicy";

const timeouts = { idleMs: 1000, absoluteMs: 10_000 };

describe("session timeouts", () => {
  it("is live inside both windows", () => {
    expect(isSessionLive({ createdAt: 0, lastSeen: 500 }, 900, timeouts)).toBe(true);
  });
  it("expires when idle", () => {
    expect(isSessionLive({ createdAt: 0, lastSeen: 500 }, 1500, timeouts)).toBe(false);
  });
  it("expires at the absolute limit even when recently active", () => {
    expect(isSessionLive({ createdAt: 0, lastSeen: 9900 }, 10_000, timeouts)).toBe(false);
  });
  it("rejects sessions without timestamps", () => {
    expect(isSessionLive({}, 0, timeouts)).toBe(false);
  });
  it("computes remaining absolute lifetime in seconds", () => {
    expect(remainingAbsoluteSeconds(0, 4000, 10_000)).toBe(6);
  });
});
