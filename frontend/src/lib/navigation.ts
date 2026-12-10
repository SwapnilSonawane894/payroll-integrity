import type { Role } from "@/lib/types";

export interface NavigationItem {
  label: string;
  href: string;
  roles: Role[];
}

const items: NavigationItem[] = [
  { label: "AI dashboard", href: "/ai-dashboard", roles: ["ADMIN", "SUPERVISOR"] },
  { label: "Fraud review", href: "/fraud-review", roles: ["ADMIN", "SUPERVISOR"] },
  { label: "Audit trail", href: "/audit-trail", roles: ["ADMIN", "SUPERVISOR"] },
  { label: "Monthly roster", href: "/monthly-roster", roles: ["ADMIN", "SUPERVISOR"] },
  { label: "Salary processing", href: "/salary-processing", roles: ["ADMIN"] },
  { label: "Employee master", href: "/employee-master", roles: ["ADMIN"] },
  { label: "Absences", href: "/absences", roles: ["ADMIN"] },
  { label: "Device management", href: "/device-management", roles: ["ADMIN"] },
  { label: "Admin settings", href: "/admin-settings", roles: ["ADMIN"] },
];

export function navigationForRoles(roles: Role[]): NavigationItem[] {
  return items.filter((item) => item.roles.some((role) => roles.includes(role)));
}

export function homeForRoles(roles: Role[]): string {
  return navigationForRoles(roles)[0]?.href ?? "/login";
}
