import { fireEvent, render, screen, within } from "@testing-library/react";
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

describe("TimesheetGrid reject confirmation", () => {
  function setup() {
    const onResolve = vi.fn();
    const row = sheet("A", "PENDING_SUPERVISOR_APPROVAL", true);
    render(<TimesheetGrid locale="en-US" onResolve={onResolve} rows={[row]} />);
    fireEvent.change(screen.getByLabelText("Resolution note for A:2026-10-24"), { target: { value: "No out punch" } });
    return { onResolve, row };
  }

  it("approves without a confirmation step", () => {
    const { onResolve, row } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Approve hours" }));
    expect(onResolve).toHaveBeenCalledWith(row, "APPROVED", 8, "No out punch");
  });

  it("asks before rejecting and does nothing when cancelled", () => {
    const { onResolve } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("alertdialog", { name: "Reject timesheet?" });
    expect(onResolve).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onResolve).not.toHaveBeenCalled();
  });

  it("rejects with 0 hours and the note only after confirmation", () => {
    const { onResolve, row } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("alertdialog", { name: "Reject timesheet?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject timesheet" }));
    expect(onResolve).toHaveBeenCalledTimes(1);
    expect(onResolve).toHaveBeenCalledWith(row, "REJECTED", 0, "No out punch");
  });
});
