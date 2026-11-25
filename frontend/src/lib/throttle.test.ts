import { afterEach, describe, expect, it } from "vitest";
import { checkThrottle, recordFailedAttempt, clearAttempts } from "@/lib/throttle";

afterEach(() => {
  clearAttempts("test-user:test-ip");
  clearAttempts("other:test-ip");
});

describe("login throttling", () => {
  it("allows attempts up to the limit", () => {
    const key = "test-user:test-ip";
    expect(checkThrottle(key, 3, 300).throttled).toBe(false);
    recordFailedAttempt(key);
    expect(checkThrottle(key, 3, 300).remaining).toBe(2);
    recordFailedAttempt(key);
    expect(checkThrottle(key, 3, 300).remaining).toBe(1);
  });

  it("throttles after the limit is reached", () => {
    const key = "test-user:test-ip";
    for (let i = 0; i < 3; i++) recordFailedAttempt(key);
    expect(checkThrottle(key, 3, 300).throttled).toBe(true);
  });

  it("tracks per username+IP independently", () => {
    recordFailedAttempt("test-user:test-ip");
    expect(checkThrottle("other:test-ip", 5, 300).remaining).toBe(5);
  });

  it("clears attempts on success", () => {
    const key = "test-user:test-ip";
    recordFailedAttempt(key);
    recordFailedAttempt(key);
    clearAttempts(key);
    expect(checkThrottle(key, 3, 300).remaining).toBe(3);
  });
});
