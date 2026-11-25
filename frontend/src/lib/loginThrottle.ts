export interface ThrottleConfig {
  maxAttempts: number;
  windowMs: number;
  lockoutMs: number;
}

interface Entry {
  failures: number[];
  lockedUntil: number;
}

export type ThrottleStore = Map<string, Entry>;

/** In-memory store: per server instance, reset on restart. */
export const loginThrottleStore: ThrottleStore = new Map();

export function throttleKey(username: string, ip: string): string {
  return `${username.trim().toLowerCase()}|${ip}`;
}

export function checkThrottle(
  store: ThrottleStore,
  key: string,
  now: number,
): { allowed: boolean; retryAfterMs: number } {
  const entry = store.get(key);
  if (entry && entry.lockedUntil > now) {
    return { allowed: false, retryAfterMs: entry.lockedUntil - now };
  }
  return { allowed: true, retryAfterMs: 0 };
}

export function recordFailure(
  store: ThrottleStore,
  key: string,
  now: number,
  config: ThrottleConfig,
): void {
  for (const [storedKey, entry] of store) {
    const idle = entry.lockedUntil <= now && entry.failures.every((t) => now - t >= config.windowMs);
    if (idle) store.delete(storedKey);
  }
  const entry = store.get(key) ?? { failures: [], lockedUntil: 0 };
  entry.failures = entry.failures.filter((t) => now - t < config.windowMs);
  entry.failures.push(now);
  if (entry.failures.length >= config.maxAttempts) {
    entry.lockedUntil = now + config.lockoutMs;
    entry.failures = [];
  }
  store.set(key, entry);
}

export function recordSuccess(store: ThrottleStore, key: string): void {
  store.delete(key);
}
