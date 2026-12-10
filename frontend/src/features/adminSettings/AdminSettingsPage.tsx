"use client";

import { RoleManager } from "@/app/(admin)/_components/RoleManager";
import { page } from "@/features/shared/page";

export function AdminSettingsPage() {
  return <main className="page-wrap">{page("Administration", "Admin settings", "A read-only view of the fixed application accounts and their role-based access.")}
    <div className="notice" style={{ marginBottom: 18 }}>No user-management API exists. This page intentionally has no account editing, invitation or role mutation controls.</div><RoleManager />
  </main>;
}
