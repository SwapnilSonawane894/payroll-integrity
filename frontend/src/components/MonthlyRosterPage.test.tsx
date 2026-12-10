import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { MonthlyRosterPage } from "@/features/roster/MonthlyRosterPage";
import { server } from "@/test/server";

const timesheet = {
  empCode: "EMP-B",
  empName: "Bob",
  shiftDate: "2026-10-24",
  firstIn: "2026-10-24T09:00:00",
  lastOut: null,
  totalHours: 8,
  missingOutPunch: true,
  imputedHours: 4,
  attribution: "SUSPECTED_TAMPERING",
  approvalStatus: "PENDING_SUPERVISOR_APPROVAL",
  deviceSn: "TERM-01",
};

describe("MonthlyRosterPage", () => {
  it("loads a TimesheetDTO through the proxy and presents human-readable status", async () => {
    server.use(
      http.get("http://localhost:3000/api/erp/api/timesheets", () =>
        HttpResponse.json([timesheet]),
      ),
    );

    render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
          <MonthlyRosterPage />
        </Providers>
      </SWRConfig>,
    );

    // The page opens on the current month; pick the month of the test data.
    fireEvent.change(await screen.findByLabelText("Month"), { target: { value: "2026-10" } });
    expect(await screen.findByText("Bob")).toBeInTheDocument();
    expect(screen.getByText("Pending supervisor")).toBeInTheDocument();
    expect(screen.getByText("suspected tampering")).toBeInTheDocument();
    expect(screen.getByText(/PF, ESIC, Professional Tax/)).toBeInTheDocument();
  });
});
