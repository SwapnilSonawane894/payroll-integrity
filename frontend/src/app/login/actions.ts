"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { erpRoutes } from "@/lib/apiClient";
import { getLoginThrottleConfig } from "@/lib/config";
import { fetchErpAsUser } from "@/lib/erp";
import { clientIp, isErpUnavailableStatus, sanitizeRoles } from "@/lib/loginPolicy";
import {
  checkThrottle,
  loginThrottleStore,
  recordFailure,
  recordSuccess,
  throttleKey,
} from "@/lib/loginThrottle";
import { homeForRoles } from "@/lib/navigation";
import { setSession } from "@/lib/session";

export interface LoginState {
  error?: string;
  /** True when the ERP could not be reached or answered 502/503/504; the page retries. */
  erpStarting?: boolean;
  /** Epoch ms when a throttle lock ends; the page shows a live countdown. */
  lockedUntil?: number;
}

const ERP_STARTING: LoginState = {
  erpStarting: true,
  error: "The ERP service is starting. Retrying automatically…",
};

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { error: "Enter both your username and password." };
  }

  const throttle = getLoginThrottleConfig();
  const key = throttleKey(username, clientIp(await headers()));
  const gate = checkThrottle(loginThrottleStore, key, Date.now());
  if (!gate.allowed) {
    return {
      error: `Too many sign-in attempts. Try again in ${Math.ceil(gate.retryAfterMs / 1000)} seconds.`,
      lockedUntil: Date.now() + gate.retryAfterMs,
    };
  }

  let response: Response;
  try {
    response = await fetchErpAsUser(erpRoutes.me, username, password);
  } catch {
    return ERP_STARTING;
  }
  if (isErpUnavailableStatus(response.status)) return ERP_STARTING;
  if (!response.ok) {
    recordFailure(loginThrottleStore, key, Date.now(), throttle);
    return { error: "Sign-in failed. Check your credentials and try again." };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { error: "The ERP returned an invalid account profile." };
  }
  const profile = (body && typeof body === "object" ? body : {}) as {
    username?: unknown;
    roles?: unknown;
  };
  if (typeof profile.username !== "string") {
    return { error: "The ERP returned an invalid account profile." };
  }

  // Unknown authorities (for example FACTOR_PASSWORD) are dropped; fail only if no known role remains.
  const roles = sanitizeRoles(profile.roles);
  if (roles.length === 0) {
    return { error: "This account has no role that can use the console." };
  }

  recordSuccess(loginThrottleStore, key);
  await setSession({ username: profile.username, roles, password });
  redirect(homeForRoles(roles));
}
