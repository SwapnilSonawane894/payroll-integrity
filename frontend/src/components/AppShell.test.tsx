import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { AppShell } from "@/components/AppShell";
import type { Role } from "@/lib/types";

vi.mock("next/navigation", () => ({ usePathname: () => "/ai-dashboard" }));
vi.mock("@/app/actions", () => ({ logoutAction: vi.fn() }));

const ADMIN_ONLY = ["Salary processing", "Employee master", "Absences", "Device management", "Admin settings"];

function renderShell(roles: Role[]) {
  render(
    <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
      <AppShell username="demo" roles={roles}><p>content</p></AppShell>
    </Providers>,
  );
  return {
    main: within(screen.getByRole("navigation", { name: "Main navigation" })),
    mobile: within(screen.getByRole("navigation", { name: "Mobile navigation" })),
  };
}

describe("AppShell navigation", () => {
  it("shows a SUPERVISOR exactly four pages and none of the admin pages", () => {
    const { main, mobile } = renderShell(["SUPERVISOR"]);
    expect(main.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/ai-dashboard", "/fraud-review", "/audit-trail", "/monthly-roster",
    ]);
    for (const label of ADMIN_ONLY) {
      expect(main.queryByRole("link", { name: new RegExp(label) })).toBeNull();
      expect(mobile.queryByRole("link", { name: new RegExp(label) })).toBeNull();
    }
  });

  it("shows an ADMIN all nine pages", () => {
    const { main } = renderShell(["ADMIN"]);
    expect(main.getAllByRole("link")).toHaveLength(9);
    for (const label of ADMIN_ONLY) {
      expect(main.getByRole("link", { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(main.getByRole("link", { name: /Absences/ })).toHaveAttribute("href", "/absences");
  });
});
