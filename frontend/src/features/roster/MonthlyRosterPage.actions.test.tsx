import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { MonthlyRosterPage } from "@/features/roster/MonthlyRosterPage";
import { server } from "@/test/server";

const api = "http://localhost:3000/api/erp/api";
const timesheet = {
  empCode: "EMP-B", empName: "Bob", shiftDate: "2026-10-24", firstIn: "2026-10-24T09:00:00", lastOut: null,
  totalHours: 8, missingOutPunch: true, imputedHours: 4, attribution: "SUSPECTED_TAMPERING",
  approvalStatus: "PENDING_SUPERVISOR_APPROVAL", deviceSn: "TERM-01",
};
const noteLabel = "Resolution note for EMP-B:2026-10-24";

function renderPage() {
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <MonthlyRosterPage />
      </Providers>
    </SWRConfig>,
  );
}

async function withNote() {
  server.use(http.get(`${api}/timesheets`, () => HttpResponse.json([timesheet])));
  renderPage();
  // The page opens on the current month; pick the month of the test data.
  fireEvent.change(await screen.findByLabelText("Month"), { target: { value: "2026-10" } });
  await screen.findByText("Bob");
  fireEvent.change(screen.getByLabelText(noteLabel), { target: { value: "Checked with supervisor" } });
}

describe("MonthlyRosterPage actions", () => {
  it("approves without confirmation and shows a success toast", async () => {
    let body: unknown;
    server.use(http.post(`${api}/timesheets/resolve`, async ({ request }) => { body = await request.json(); return HttpResponse.json({ status: "ok" }); }));
    await withNote();
    fireEvent.click(screen.getByRole("button", { name: "Approve hours" }));
    expect(await screen.findByText("Timesheet resolution recorded for EMP-B:2026-10-24.")).toBeInTheDocument();
    expect(body).toEqual({ empCode: "EMP-B", shiftDate: "2026-10-24", decision: "APPROVED", approvedHours: 4, resolutionNote: "Checked with supervisor" });
  });

  it("asks before rejecting, then posts a rejection with 0 hours", async () => {
    let body: unknown;
    let calls = 0;
    server.use(http.post(`${api}/timesheets/resolve`, async ({ request }) => { calls += 1; body = await request.json(); return HttpResponse.json({ status: "ok" }); }));
    await withNote();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Reject timesheet?" });
    expect(calls).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject timesheet" }));
    await waitFor(() => expect(calls).toBe(1));
    expect(body).toMatchObject({ decision: "REJECTED", approvedHours: 0, resolutionNote: "Checked with supervisor" });
    expect(await screen.findByText("Timesheet resolution recorded for EMP-B:2026-10-24.")).toBeInTheDocument();
  });

  it("shows the ERP error as an alert toast", async () => {
    server.use(http.post(`${api}/timesheets/resolve`, () =>
      HttpResponse.json({ code: "CONFLICT", message: "Already resolved", details: [] }, { status: 409 })));
    await withNote();
    fireEvent.click(screen.getByRole("button", { name: "Approve hours" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already resolved");
  });
});
