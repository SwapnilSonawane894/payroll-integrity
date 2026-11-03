import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";

export default async function PayrollLayout({ children }: { children: ReactNode }) {
  const user = await requireUser(["ADMIN", "SUPERVISOR"]);
  return <AppShell username={user.username} roles={user.roles}>{children}</AppShell>;
}
