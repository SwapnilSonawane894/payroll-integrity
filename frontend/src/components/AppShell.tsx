"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { SessionActivity } from "@/components/SessionActivity";
import { navigationForRoles } from "@/lib/navigation";
import type { Role } from "@/lib/types";

export function AppShell({ username, roles, children }: { username: string; roles: Role[]; children: ReactNode }) {
  const path = usePathname();
  const items = navigationForRoles(roles);
  const initials = username.slice(0, 2).toUpperCase();
  return <div className="app-shell">
    <SessionActivity />
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><div className="brand-symbol">PI</div><div className="brand-name">Payroll Integrity</div></div><div className="brand-sub">Operations console</div></div>
      <div className="nav-label">Workspace</div>
      <nav className="nav-list" aria-label="Main navigation">
        {items.map((item, index) => <Link key={item.href} href={item.href} className={`nav-link ${path === item.href ? "active" : ""}`} aria-current={path === item.href ? "page" : undefined}>
          <span className="nav-index">{String(index + 1).padStart(2, "0")}</span><span>{item.label}</span>
        </Link>)}
      </nav>
      <div className="sidebar-bottom"><div className="user-card"><div className="user-initial" aria-hidden="true">{initials}</div><div className="user-meta"><div className="user-name">{username}</div><div className="user-role">{roles.join(" · ")}</div></div></div><form action={logoutAction}><button className="logout" type="submit">Sign out</button></form></div>
    </aside>
    <div className="main-area"><header className="topbar"><span className="topbar-kicker">Integrity / Review desk</span><span className="topbar-date">ERP-connected workspace</span></header>{children}</div>
    <nav className="mobile-menu" aria-label="Mobile navigation"><div className="mobile-menu-inner">{items.map((item, index) => <Link key={item.href} href={item.href} className={`nav-link ${path === item.href ? "active" : ""}`} aria-current={path === item.href ? "page" : undefined}><span className="nav-index">{index + 1}</span>{item.label}</Link>)}<form action={logoutAction}><button className="nav-link" type="submit">Sign out</button></form></div></nav>
  </div>;
}
