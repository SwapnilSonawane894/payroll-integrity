import type { Role } from "@/lib/types";

/** Keeps only ADMIN and SUPERVISOR; the ERP may also return other authorities. */
export function sanitizeRoles(value: unknown): Role[] {
  if (!Array.isArray(value)) return [];
  const roles: Role[] = [];
  for (const entry of value) {
    if ((entry === "ADMIN" || entry === "SUPERVISOR") && !roles.includes(entry)) {
      roles.push(entry);
    }
  }
  return roles;
}

export function isErpUnavailableStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

/** Best-effort client address. Only trust forwarded headers behind your own reverse proxy. */
export function clientIp(source: Pick<Headers, "get">): string {
  const forwarded = source.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || source.get("x-real-ip")?.trim() || "unknown";
}
