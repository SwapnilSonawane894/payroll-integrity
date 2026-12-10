import { describe, expect, it } from "vitest";
import { homeForRoles, navigationForRoles } from "@/lib/navigation";
import {
  formatCurrency,
  formatHours,
  formatEpochSeconds,
  humanizeStatus,
  minutesToHours,
  parseDetail,
} from "@/lib/utils";

describe("display helpers", () => {
  it("uses human labels for payroll statuses", () => {
    expect(humanizeStatus("TRUSTED_AUTO_APPROVED")).toBe("Auto-approved");
    expect(humanizeStatus("AUDIT_REQUIRED")).toBe("Audit required");
    expect(humanizeStatus("SUSPICIOUS_CLOCK_TAMPERING_HELD")).toBe("Held: clock concern");
    expect(humanizeStatus("UNUSUAL_DURATION_NEEDS_REVIEW")).toBe("Needs review");
    expect(humanizeStatus("SUPERVISOR_RESOLVED")).toBe("Supervisor resolved");
    expect(humanizeStatus("REJECTED")).toBe("Rejected");
  });

  it("formats configured values and integer-minute ledger amounts", () => {
    expect(formatHours(2.5, "en-US")).toBe("2.5");
    expect(minutesToHours(240)).toBe(4);
    expect(formatCurrency(1234, "en-US", "USD")).toBe("$1,234.00");
    expect(formatEpochSeconds(0, "en-US", "UTC")).toContain("1970");
  });

  it("parses JSON flag detail but leaves plain text intact", () => {
    expect(parseDetail('{"source":"terminal"}')).toEqual({ source: "terminal" });
    expect(parseDetail("plain text")).toBe("plain text");
  });
});

describe("role navigation", () => {
  it("limits supervisor access and redirects each role to its first allowed page", () => {
    const supervisorItems = navigationForRoles(["SUPERVISOR"]);
    expect(supervisorItems.map((item) => item.href)).toEqual([
      "/ai-dashboard",
      "/fraud-review",
      "/audit-trail",
      "/monthly-roster",
    ]);
    expect(homeForRoles(["SUPERVISOR"])).toBe("/ai-dashboard");
    expect(navigationForRoles(["ADMIN"])).toHaveLength(9);
    expect(homeForRoles([])).toBe("/login");
  });

  it("lists Absences for ADMIN only", () => {
    expect(navigationForRoles(["ADMIN"]).map((item) => item.href)).toContain("/absences");
    expect(navigationForRoles(["SUPERVISOR"]).map((item) => item.href)).not.toContain("/absences");
  });
});
