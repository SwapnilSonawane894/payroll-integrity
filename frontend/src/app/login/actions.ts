"use server";

import { redirect } from "next/navigation";
import { erpRoutes } from "@/lib/apiClient";
import { fetchErpAsUser } from "@/lib/erp";
import { homeForRoles } from "@/lib/navigation";
import { setSession } from "@/lib/session";
import type { CurrentUser, Role } from "@/lib/types";

export interface LoginState {
  error?: string;
}

function isRole(value: unknown): value is Role {
  return value === "ADMIN" || value === "SUPERVISOR";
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

  let currentUser: CurrentUser;
  try {
    const response = await fetchErpAsUser(erpRoutes.me, username, password);
    if (!response.ok) {
      return { error: "Sign-in failed. Check your credentials and try again." };
    }
    currentUser = (await response.json()) as CurrentUser;
  } catch {
    return { error: "The ERP service could not be reached. Try again shortly." };
  }

  if (
    typeof currentUser.username !== "string" ||
    !Array.isArray(currentUser.roles) ||
    currentUser.roles.length === 0 ||
    !currentUser.roles.every(isRole)
  ) {
    return { error: "The ERP returned an invalid account profile." };
  }
  await setSession({
    username: currentUser.username,
    roles: currentUser.roles,
    password,
  });
  redirect(homeForRoles(currentUser.roles));
}
