import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Timesheet } from "@/lib/types";
import { TimesheetGrid } from "@/app/(payroll)/_components/TimesheetGrid";

function sheet(overrides: Partial<Timesheet>): Timesheet {
  return {
    empCode: "E1", empName: "Asha Rao", shiftDate: "2026-10-24", firstIn: "2026-10-24T09:00:00",
    lastOut: "2026-10-24T17:30:00", totalHours: 8, missingOutPunch: false, imputedHours: null,
    attribution: "NORMAL", approvalStatus: "AUTO_APPROVED", deviceSn: "TERM-01", ...overrides,
  };
}

describe("TimesheetGrid unregistered PINs", () => {
  it("labels Unknown User rows and leaves registered employees alone", () => {
    render(<TimesheetGrid locale="en-US" onResolve={vi.fn()} rows={[sheet({ empCode: "7", empName: "Unknown User" }), sheet({})]} />);
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]).getByText("Unregistered PIN - not paid")).toBeInTheDocument();
    expect(within(rows[2]).queryByText("Unregistered PIN - not paid")).not.toBeInTheDocument();
    expect(screen.getAllByText("Unregistered PIN - not paid")).toHaveLength(1);
  });
});

describe("TimesheetGrid time display", () => {
  it("formats First in and Last out with the locale instead of showing the raw value", () => {
    render(<TimesheetGrid locale="en-US" onResolve={vi.fn()} rows={[sheet({})]} />);
    expect(screen.queryByText("2026-10-24T09:00:00")).not.toBeInTheDocument();
    expect(screen.getByText(/Oct 24, 2026.*9:00/)).toBeInTheDocument();
    expect(screen.getByText(/Oct 24, 2026.*5:30/)).toBeInTheDocument();
  });

  it("converts times that carry a zone into the configured time zone", () => {
    render(<TimesheetGrid locale="en-US" timeZone="Asia/Kolkata" onResolve={vi.fn()} rows={[sheet({ lastOut: "2026-10-24T11:30:00Z" })]} />);
    expect(screen.getByText(/Oct 24, 2026.*5:00/)).toBeInTheDocument();
  });

  it("keeps the dash for a missing first in and the word Missing for a missing last out", () => {
    render(<TimesheetGrid locale="en-US" onResolve={vi.fn()} rows={[sheet({ firstIn: null, lastOut: null })]} />);
    expect(screen.getByText("—", { selector: "td.mono" })).toBeInTheDocument();
    expect(screen.getByText("Missing")).toBeInTheDocument();
  });
});
