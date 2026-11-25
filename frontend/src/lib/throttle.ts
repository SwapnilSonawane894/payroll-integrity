interface AttemptRecord {
  count: number;
  firstAt: number;
}

const attempts = new Map<string, AttemptRecord>();

export function checkThrottle(
  key: string,
  maxAttempts: number,
  windowSeconds: number,
): { throttled: boolean; remaining: number } {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && now - entry.firstAt > windowSeconds * 1000) {
    attempts.delete(key);
  }
  const current = attempts.get(key);
  if (current && current.count >= maxAttempts) {
    return { throttled: true, remaining: 0 };
  }
  return { throttled: false, remaining: maxAttempts - (current?.count ?? 0) };
}

export function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  attempts.set(key, {
    count: (entry?.count ?? 0) + 1,
    firstAt: entry?.firstAt ?? now,
  });
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}
