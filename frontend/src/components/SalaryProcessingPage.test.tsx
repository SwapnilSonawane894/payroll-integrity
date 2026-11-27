import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { SalaryProcessingPage } from "@/features/salaryProcessing/SalaryProcessingPage";
import { server } from "@/test/server";

const api = "http://localhost:3000/api/erp/api";

function emptyListHandlers() {
  server.use(
    http.get(`${api}/payroll/periods`, () => HttpResponse.json([])),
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
    emptyListHandlers();
    renderPage();
    expect(screen.getByText(/PF, ESIC, Professional Tax and the hourly rate are configuration placeholders pending accountant review/)).toBeInTheDocument();
    await screen.findByRole("button", { name: "Reconcile adjustments" });
  });

  it("drops the success message when a later action fails", async () => {
    emptyListHandlers();
    let calls = 0;
    server.use(
      http.post(`${api}/payroll/adjustments/reconcile`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({})
          : HttpResponse.json({ code: "RECONCILE_FAILED", message: "Reconcile failed", details: [] }, { status: 500 });
      }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Reconcile adjustments" }));
    expect(await screen.findByText("Payroll adjustments reconciled.")).toBeInTheDocument();

    const again = screen.getByRole("button", { name: "Reconcile adjustments" });
    await waitFor(() => expect(again).toBeEnabled());
    fireEvent.click(again);

    expect(await screen.findByText("Reconcile failed")).toBeInTheDocument();
    expect(screen.queryByText("Payroll adjustments reconciled.")).not.toBeInTheDocument();
  });
});
