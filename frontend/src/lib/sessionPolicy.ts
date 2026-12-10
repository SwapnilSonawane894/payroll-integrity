export interface SessionTimeouts {
  idleMs: number;
  absoluteMs: number;
}

/** A session is live only while both the idle and the absolute window are open. */
export function isSessionLive(
  session: Record<string, unknown>,
  now: number,
  timeouts: SessionTimeouts,
): boolean {
  const { createdAt, lastSeen } = session;
  if (typeof createdAt !== "number" || typeof lastSeen !== "number") return false;
  if (now - createdAt >= timeouts.absoluteMs) return false;
  if (now - lastSeen >= timeouts.idleMs) return false;
  return true;
}

export function remainingAbsoluteSeconds(
  createdAt: number,
  now: number,
  absoluteMs: number,
): number {
  return Math.floor((createdAt + absoluteMs - now) / 1000);
}
