import "server-only";

import { redirect } from "next/navigation";
import { homeForRoles } from "@/lib/navigation";
import { getSession } from "@/lib/session";
import type { CurrentUser, Role } from "@/lib/types";

export async function requireUser(
  allowedRoles?: Role[],
): Promise<CurrentUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (allowedRoles && !allowedRoles.some((role) => session.roles.includes(role))) {
    redirect(homeForRoles(session.roles));
  }
  return { username: session.username, roles: session.roles };
}
