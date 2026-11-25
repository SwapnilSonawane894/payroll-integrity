import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
import { Providers } from "@/app/providers";
import { MonthlyRosterPage } from "@/components/ConsolePages";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";

const pendingRow = {
  empCode: "EMP-A",
  empName: "Alice",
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

const resolvedRow = {
  ...pendingRow,
  empCode: "EMP-B",
  empName: "Bob",
  approvalStatus: "SUPERVISOR_RESOLVED",
  missingOutPunch: true,
};

function renderWithProviders(node: React.ReactNode) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        {node}
      </Providers>
    </SWRConfig>,
  );
}

describe("TimesheetGrid resolve gating", () => {
  it("offers resolve controls only for PENDING_SUPERVISOR_APPROVAL", async () => {
    server.use(
      http.get("http://localhost:3000/api/erp/api/timesheets", () =>
        HttpResponse.json([pendingRow, resolvedRow]),
      ),
    );

    renderWithProviders(<MonthlyRosterPage />);

    expect(await screen.findByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /Approve hours/ })).toBeInTheDocument();
    expect(screen.getByText("No action required")).toBeInTheDocument();
  });

  it("shows no resolve controls when all rows are resolved", async () => {
    server.use(
      http.get("http://localhost:3000/api/erp/api/timesheets", () =>
        HttpResponse.json([resolvedRow]),
      ),
    );

    renderWithProviders(<MonthlyRosterPage />);

    expect(await screen.findByText("Bob")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve hours/ })).not.toBeInTheDocument();
  });
});
