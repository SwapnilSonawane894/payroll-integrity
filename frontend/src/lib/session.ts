import "server-only";

import { cookies, headers } from "next/headers";
import { getServerConfig } from "@/lib/config";
import { sealSession, unsealSession } from "@/lib/sessionCrypto";
import { isSessionLive, remainingAbsoluteSeconds } from "@/lib/sessionPolicy";
import type { AuthSession, Role } from "@/lib/types";

const COOKIE_NAME = "payroll_integrity_session";

function validRoles(value: unknown): value is Role[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((role) => role === "ADMIN" || role === "SUPERVISOR")
  );
}

/**
 * Writes the session cookie. `createdAt` is preserved across refreshes so the
 * absolute timeout counts from sign-in; `lastSeen` is reset on every write.
 */
export async function setSession(
  session: AuthSession,
  options: { createdAt?: number } = {},
): Promise<void> {
  const { sessionSecret, sessionAbsoluteTimeoutMs } = getServerConfig();
  const now = Date.now();
  const createdAt = options.createdAt ?? now;
  const ttlSeconds = remainingAbsoluteSeconds(createdAt, now, sessionAbsoluteTimeoutMs);
  if (ttlSeconds <= 0) throw new Error("Session lifetime has elapsed.");

  const token = await sealSession({ ...session, createdAt, lastSeen: now }, sessionSecret, ttlSeconds);
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const forwardedProtocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: forwardedProtocol === "https" || process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ttlSeconds,
  });
}

export async function getSession(): Promise<AuthSession | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { sessionSecret, sessionIdleTimeoutMs, sessionAbsoluteTimeoutMs } = getServerConfig();
    const payload = await unsealSession<AuthSession>(token, sessionSecret);
    if (
      typeof payload.username !== "string" ||
      typeof payload.password !== "string" ||
      !validRoles(payload.roles)
    ) {
      return null;
    }
    const live = isSessionLive(payload, Date.now(), {
      idleMs: sessionIdleTimeoutMs,
      absoluteMs: sessionAbsoluteTimeoutMs,
    });
    return live ? payload : null;
  } catch {
    return null;
  }
}

/** Records user activity. Returns false when there is no live session. */
export async function touchSession(): Promise<boolean> {
  const session = await getSession();
  if (!session || typeof session.createdAt !== "number") return false;
  await setSession(session, { createdAt: session.createdAt });
  return true;
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
