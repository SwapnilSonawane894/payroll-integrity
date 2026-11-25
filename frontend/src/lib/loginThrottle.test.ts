import { describe, expect, it } from "vitest";
import { checkThrottle, recordFailure, recordSuccess, throttleKey, type ThrottleStore } from "@/lib/loginThrottle";

const config = { maxAttempts: 3, windowMs: 1000, lockoutMs: 5000 };

describe("login throttle", () => {
  it("locks a username+IP pair after the configured failures and unlocks after the lockout", () => {
    const store: ThrottleStore = new Map();
    const key = throttleKey("Jane", "1.1.1.1");
    for (let i = 0; i < 3; i += 1) recordFailure(store, key, 100 + i, config);
    expect(checkThrottle(store, key, 200).allowed).toBe(false);
    expect(checkThrottle(store, key, 5200).allowed).toBe(true);
  });

  it("keys per username and IP, case-insensitively for the username", () => {
    const store: ThrottleStore = new Map();
    for (let i = 0; i < 3; i += 1) recordFailure(store, throttleKey("Jane", "1.1.1.1"), 10 + i, config);
    expect(checkThrottle(store, throttleKey("jane", "1.1.1.1"), 50).allowed).toBe(false);
    expect(checkThrottle(store, throttleKey("jane", "9.9.9.9"), 50).allowed).toBe(true);
    expect(checkThrottle(store, throttleKey("other", "1.1.1.1"), 50).allowed).toBe(true);
  });

  it("forgets failures outside the window and clears on success", () => {
    const store: ThrottleStore = new Map();
    const key = throttleKey("jane", "1.1.1.1");
    recordFailure(store, key, 0, config);
    recordFailure(store, key, 10, config);
    recordFailure(store, key, 5000, config);
    expect(checkThrottle(store, key, 5001).allowed).toBe(true);
    recordSuccess(store, key);
    expect(store.has(key)).toBe(false);
  });
});
