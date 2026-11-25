import type { Role } from "@/lib/types";

const VALID_ROLES = new Set<Role>(["ADMIN", "SUPERVISOR"]);

export function filterRoles(values: unknown): Role[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is Role => VALID_ROLES.has(value as Role));
}
