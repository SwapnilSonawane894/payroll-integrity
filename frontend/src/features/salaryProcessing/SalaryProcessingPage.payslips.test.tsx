import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { server } from "@/test/server";

vi.mock("@/features/roster/downloadFile", () => ({ downloadTextFile: vi.fn() }));

import { downloadTextFile } from "@/features/roster/downloadFile";
import { SalaryProcessingPage } from "@/features/salaryProcessing/SalaryProcessingPage";

const api = "http://localhost:3000/api/erp/api";
const openPeriod = { id: 1, periodCode: "2026-10", startDate: "2026-10-01", endDate: "2026-10-31", status: "OPEN", closedAt: null };
const slip = {
  empCode: "E1", empName: "Asha Rao", periodCode: "2026-10", totalRegularHours: 160, totalApprovedOvertime: 4,
  suppressedFraudOvertime: 0, pendingAuditOvertime: 1, grossSalary: 21000, pfDeduction: 1500, esicDeduction: 150,
  professionalTax: 200, netSalary: 18000,
};

function renderPage(slips: unknown[]) {
  server.use(
    http.get(`${api}/payroll/periods`, () => HttpResponse.json([openPeriod])),
    http.get(`${api}/payroll/adjustments`, () => HttpResponse.json([])),
    http.get(`${api}/overtime/analysis`, () => HttpResponse.json([])),
    http.get(`${api}/payroll/payslips/generate/2026-10`, () => HttpResponse.json(slips)),
  );
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <SalaryProcessingPage />
      </Providers>
    </SWRConfig>,
  );
}

describe("SalaryProcessingPage notices", () => {
  it("keeps the placeholder notice and adds the salary profile notice", async () => {
    renderPage([]);
    expect(screen.getByText(/PF, ESIC, Professional Tax and the hourly rate are configuration placeholders pending accountant review/)).toBeInTheDocument();
    expect(screen.getByText(/Salary profiles and statutory rules are pending company policy and accountant review\./)).toBeInTheDocument();
    await screen.findByRole("button", { name: "View payslips" });
  });
});

describe("SalaryProcessingPage payslips", () => {
  it("shows the new columns, tolerating an old response without them", async () => {
    renderPage([slip]);
    fireEvent.click(await screen.findByRole("button", { name: "View payslips" }));
    expect(await screen.findByRole("columnheader", { name: "Paid days" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Employer ESIC" })).toBeInTheDocument();
    expect(screen.getByText("Asha Rao")).toBeInTheDocument();
  });

  it("exports the payslips as CSV", async () => {
    renderPage([slip, { ...slip, empCode: "E2", empName: "Ravi Kumar", paidDays: 24, basicEarned: "12000.00" }]);
    fireEvent.click(await screen.findByRole("button", { name: "View payslips" }));
    fireEvent.click(await screen.findByRole("button", { name: "Export payslips CSV" }));
    expect(downloadTextFile).toHaveBeenCalledTimes(1);
    const [filename, content, mime] = vi.mocked(downloadTextFile).mock.calls[0];
    expect(filename).toBe("payslips-2026-10.csv");
    expect(mime).toBe("text/csv");
    expect(content).toContain("Employer PF");
    expect(content).toContain("Ravi Kumar");
    expect(await screen.findByText("Exported 2 payslips to payslips-2026-10.csv.")).toBeInTheDocument();
  });

  it("offers no export when there are no payslips", async () => {
    renderPage([]);
    fireEvent.click(await screen.findByRole("button", { name: "View payslips" }));
    expect(await screen.findByText("No payslips generated")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export payslips CSV" })).not.toBeInTheDocument();
  });
});
