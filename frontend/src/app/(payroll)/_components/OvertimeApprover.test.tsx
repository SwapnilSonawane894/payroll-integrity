import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { OvertimeRecord } from "@/lib/types";
import { OvertimeApprover } from "@/app/(payroll)/_components/OvertimeApprover";

const record: OvertimeRecord = {
  empCode: "E1", empName: "Asha", shiftDate: "2026-10-24", totalHoursWorked: 11, regularHours: 8, overtimeHours: 3,
  deviceTrustState: "AMBER", sensorFlagsCount: 1, overtimeStatus: "AUDIT_REQUIRED", auditReason: "Clock drift",
  mlAnomalyScore: null, isMlAnomalous: null, mlBaselineModel: null, mlExplainability: null,
};

function setup() {
  const onDecision = vi.fn();
  render(<OvertimeApprover records={[record]} onDecision={onDecision} locale="en-US" />);
  fireEvent.change(screen.getByLabelText("Resolution note for E1:2026-10-24"), { target: { value: "Verified with gate log" } });
  return onDecision;
}

describe("OvertimeApprover", () => {
  it("approves without a confirmation step", () => {
    const onDecision = setup();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onDecision).toHaveBeenCalledWith(record, "APPROVED", "Verified with gate log");
  });

  it("asks before rejecting and does nothing when cancelled", () => {
    const onDecision = setup();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("alertdialog", { name: "Reject overtime?" });
    expect(onDecision).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onDecision).not.toHaveBeenCalled();
  });

  it("closes the dialog on Escape without rejecting", () => {
    const onDecision = setup();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onDecision).not.toHaveBeenCalled();
  });

  it("rejects with the entered note only after confirmation", () => {
    const onDecision = setup();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("alertdialog", { name: "Reject overtime?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject overtime" }));
    expect(onDecision).toHaveBeenCalledTimes(1);
    expect(onDecision).toHaveBeenCalledWith(record, "REJECTED", "Verified with gate log");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
