import { describe, expect, it } from "vitest";
import { canResolveTimesheet } from "@/features/roster/timesheetRules";

describe("canResolveTimesheet", () => {
  it("allows only PENDING_SUPERVISOR_APPROVAL", () => {
    expect(canResolveTimesheet({ approvalStatus: "PENDING_SUPERVISOR_APPROVAL" })).toBe(true);
    for (const status of ["AUTO_APPROVED", "IN_PROGRESS", "SUPERVISOR_RESOLVED", "REJECTED"]) {
      expect(canResolveTimesheet({ approvalStatus: status })).toBe(false);
    }
  });
});
