"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { erpRoutes } from "@/lib/apiClient";
import { getLoginConfig } from "@/lib/config";
import { fetchErpAsUser } from "@/lib/erp";
import { homeForRoles } from "@/lib/navigation";
import { setSession } from "@/lib/session";
import { checkThrottle, recordFailedAttempt, clearAttempts } from "@/lib/throttle";
import type { CurrentUser, Role } from "@/lib/types";

export interface LoginState {
  error?: string;
  warning?: string;
}

const VALID_ROLES = new Set<Role>(["ADMIN", "SUPERVISOR"]);

export function filterRoles(values: unknown): Role[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is Role => VALID_ROLES.has(value as Role));
}

async function clientIp(): Promise<string> {
  const headerValues = await headers();
  const forwardedFor = headerValues.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  const realIp = headerValues.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { error: "Enter both your username and password." };
  }

  const { maxAttempts, windowSeconds } = getLoginConfig();
  const ip = await clientIp();
  const throttleKey = `${username}:${ip}`;
  const { throttled, remaining } = checkThrottle(throttleKey, maxAttempts, windowSeconds);
  if (throttled) {
    return { error: `Too many attempts. Try again in ${windowSeconds} seconds.` };
  }

  let raw: unknown;
  try {
    const response = await fetchErpAsUser(erpRoutes.me, username, password);
    if (!response.ok) {
      recordFailedAttempt(throttleKey);
      const attemptsLeft = remaining - 1;
      if (attemptsLeft > 0 && attemptsLeft <= 2) {
        return { error: "Sign-in failed. Check your credentials and try again.", warning: `${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining before a short lockout.` };
      }
      return { error: "Sign-in failed. Check your credentials and try again." };
    }
    raw = await response.json();
  } catch {
    return { error: "The ERP service could not be reached. Try again shortly." };
  }

  if (typeof raw !== "object" || raw === null || typeof (raw as Record<string, unknown>).username !== "string") {
    return { error: "The ERP returned an invalid account profile." };
  }

  const roles = filterRoles((raw as Record<string, unknown>).roles);
  if (roles.length === 0) {
    return { error: "Your account does not have an authorised role for this console." };
  }

  clearAttempts(throttleKey);

  const currentUser: CurrentUser = {
    username: (raw as Record<string, unknown>).username as string,
    roles,
  };

  await setSession({
    username: currentUser.username,
    roles: currentUser.roles,
    password,
  });
  redirect(homeForRoles(currentUser.roles));
}
