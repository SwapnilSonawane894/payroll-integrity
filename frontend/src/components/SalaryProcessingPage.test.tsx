import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { SalaryProcessingPage } from "@/features/salaryProcessing/SalaryProcessingPage";
import { server } from "@/test/server";

const api = "http://localhost:3000/api/erp/api";
const openPeriod = { id: 1, periodCode: "2026-10", startDate: "2026-10-01", endDate: "2026-10-31", status: "OPEN", closedAt: null };

function listHandlers(periods: unknown[] = []) {
  server.use(
    http.get(`${api}/payroll/periods`, () => HttpResponse.json(periods)),
    http.get(`${api}/payroll/adjustments`, () => HttpResponse.json([])),
    http.get(`${api}/overtime/analysis`, () => HttpResponse.json([])),
  );
}

function renderPage() {
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <SalaryProcessingPage />
      </Providers>
    </SWRConfig>,
  );
}

describe("SalaryProcessingPage", () => {
  it("keeps the payroll configuration notice", async () => {
    listHandlers();
    renderPage();
    expect(screen.getByText(/PF, ESIC, Professional Tax and the hourly rate are configuration placeholders pending accountant review/)).toBeInTheDocument();
    await screen.findByRole("button", { name: "Reconcile adjustments" });
  });

  it("confirms before closing a period and only posts after confirmation", async () => {
    listHandlers([openPeriod]);
    let closeCalls = 0;
    server.use(http.post(`${api}/payroll/periods/1/close`, () => { closeCalls += 1; return HttpResponse.json({}); }));
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Close period" }));
    let dialog = await screen.findByRole("alertdialog", { name: "Close payroll period?" });
    expect(dialog).toHaveTextContent("2026-10");
    expect(closeCalls).toBe(0);

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(closeCalls).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Close period" }));
    dialog = await screen.findByRole("alertdialog", { name: "Close payroll period?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Close period" }));
    await waitFor(() => expect(closeCalls).toBe(1));
    expect(await screen.findByText("Payroll period closed.")).toBeInTheDocument();
  });

  it("shows a success toast after reconciling", async () => {
    listHandlers();
    server.use(http.post(`${api}/payroll/adjustments/reconcile`, () => HttpResponse.json({})));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reconcile adjustments" }));
    expect(await screen.findByText("Payroll adjustments reconciled.")).toBeInTheDocument();
  });

  it("shows an error toast with role alert when an action fails", async () => {
    listHandlers();
    server.use(http.post(`${api}/payroll/adjustments/reconcile`, () =>
      HttpResponse.json({ code: "RECONCILE_FAILED", message: "Reconcile failed", details: [] }, { status: 500 })));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reconcile adjustments" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Reconcile failed");
  });
});
