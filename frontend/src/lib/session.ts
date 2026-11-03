import "server-only";

import { cookies, headers } from "next/headers";
import { getServerConfig } from "@/lib/config";
import { sealSession, unsealSession } from "@/lib/sessionCrypto";
import type { AuthSession, Role } from "@/lib/types";

const COOKIE_NAME = "payroll_integrity_session";
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

function validRoles(value: unknown): value is Role[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((role) => role === "ADMIN" || role === "SUPERVISOR")
  );
}

export async function setSession(session: AuthSession): Promise<void> {
  const { sessionSecret } = getServerConfig();
  const token = await sealSession(session, sessionSecret);
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const forwardedProtocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: forwardedProtocol === "https" || process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function getSession(): Promise<AuthSession | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { sessionSecret } = getServerConfig();
    const payload = await unsealSession<AuthSession>(token, sessionSecret);
    if (
      typeof payload.username !== "string" ||
      typeof payload.password !== "string" ||
      !validRoles(payload.roles)
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
