import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Timesheet } from "@/lib/types";
import { TimesheetGrid } from "@/app/(payroll)/_components/TimesheetGrid";

function sheet(empCode: string, approvalStatus: string, missingOutPunch: boolean): Timesheet {
  return {
    empCode, empName: `Name ${empCode}`, shiftDate: "2026-10-24", firstIn: "2026-10-24T09:00:00",
    lastOut: missingOutPunch ? null : "2026-10-24T17:00:00", totalHours: 8, missingOutPunch,
    imputedHours: null, attribution: "NORMAL", approvalStatus, deviceSn: "TERM-01",
  };
}

describe("TimesheetGrid resolution", () => {
  it("offers resolve only for PENDING_SUPERVISOR_APPROVAL, even when an out punch is missing", () => {
    render(<TimesheetGrid locale="en-US" onResolve={vi.fn()} rows={[
      sheet("A", "PENDING_SUPERVISOR_APPROVAL", true),
      sheet("B", "IN_PROGRESS", true),
      sheet("C", "AUTO_APPROVED", false),
    ]} />);
    expect(screen.getByLabelText("Resolution note for A:2026-10-24")).toBeInTheDocument();
    expect(screen.queryByLabelText("Resolution note for B:2026-10-24")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Resolution note for C:2026-10-24")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Approve hours" })).toHaveLength(1);
  });
});
