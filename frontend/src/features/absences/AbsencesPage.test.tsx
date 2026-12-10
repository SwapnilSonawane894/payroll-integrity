import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { AbsencesPage } from "@/features/absences/AbsencesPage";
import { server } from "@/test/server";

const api = "http://localhost:3000/api/erp/api";
const employees = [
  { id: 1, empCode: "E1", fullName: "Asha Rao", department: "Ops" },
  { id: 2, empCode: "E2", fullName: "Ravi Kumar", department: "Ops" },
];
type Row = { id: number; empCode: string; startDate: string; endDate: string; type: string; note: string | null };
const medical: Row = { id: 1, empCode: "E1", startDate: "2026-10-05", endDate: "2026-10-07", type: "MEDICAL", note: "Flu" };
const personal: Row = { id: 2, empCode: "E2", startDate: "2026-11-02", endDate: "2026-11-02", type: "OPERATIONAL_CLOSURE", note: null };

function setup(rows: Row[] = [medical, personal]) {
  const queries: Array<string | null> = [];
  server.use(
    http.get(`${api}/employees`, () => HttpResponse.json(employees)),
    http.get(`${api}/absences`, ({ request }) => {
      const code = new URL(request.url).searchParams.get("empCode");
      queries.push(code);
      return HttpResponse.json(rows.filter((row) => !code || row.empCode === code));
    }),
  );
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <AbsencesPage />
      </Providers>
    </SWRConfig>,
  );
  return queries;
}

function capturePost() {
  const state: { body: unknown; calls: number } = { body: undefined, calls: 0 };
  server.use(http.post(`${api}/absences`, async ({ request }) => { state.calls += 1; state.body = await request.json(); return HttpResponse.json({ id: 9 }); }));
  return state;
}

async function fillForm(overrides: { end?: string } = {}) {
  await screen.findAllByRole("option", { name: "Asha Rao (E1)" });
  fireEvent.change(screen.getByLabelText("Employee"), { target: { value: "E1" } });
  fireEvent.change(screen.getByLabelText("Type"), { target: { value: "MEDICAL" } });
  fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-10-05" } });
  fireEvent.change(screen.getByLabelText("End date"), { target: { value: overrides.end ?? "2026-10-07" } });
  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Flu" } });
}

describe("AbsencesPage notice", () => {
  it("says paid types are a server setting pending policy review, and does not state paid or unpaid", async () => {
    setup();
    expect(screen.getByText("Which absence types are paid is configured on the server and is pending company policy and accountant review.")).toBeInTheDocument();
    await screen.findByRole("table");
    expect(screen.queryByText(/unpaid/i)).not.toBeInTheDocument();
  });
});

describe("AbsencesPage table", () => {
  it("shows human type labels, locale-formatted dates, names and notes", async () => {
    setup();
    const table = within(await screen.findByRole("table"));
    expect(table.getByText("Medical")).toBeInTheDocument();
    expect(table.getByText("Operational closure")).toBeInTheDocument();
    expect(table.queryByText("OPERATIONAL_CLOSURE")).not.toBeInTheDocument();
    expect(table.getByText("Asha Rao")).toBeInTheDocument();
    expect(table.getAllByText(/Oct.*2026/, { selector: "td" })).toHaveLength(2);
    expect(table.queryByText("2026-10-05")).not.toBeInTheDocument();
    expect(table.getByText("Flu")).toBeInTheDocument();
    expect(screen.getByText("2 absences")).toBeInTheDocument();
  });

  it("shows text that looks like a formula or markup as plain text", async () => {
    setup([{ ...medical, note: "=HYPERLINK(\"http://x\")<b>hi</b>" }]);
    const table = within(await screen.findByRole("table"));
    expect(table.getByText("=HYPERLINK(\"http://x\")<b>hi</b>")).toBeInTheDocument();
    expect(table.queryByText("hi", { selector: "b" })).not.toBeInTheDocument();
  });

  it("filters by employee through the empCode query", async () => {
    const queries = setup();
    await screen.findByRole("table");
    await screen.findAllByRole("option", { name: "Ravi Kumar (E2)" });
    fireEvent.change(screen.getByLabelText("Filter by employee"), { target: { value: "E2" } });
    await waitFor(() => expect(queries).toContain("E2"));
    await waitFor(() => expect(within(screen.getByRole("table")).queryByText("Asha Rao")).not.toBeInTheDocument());
    expect(within(screen.getByRole("table")).getByText("Ravi Kumar")).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    setup([]);
    expect(await screen.findByText("No absences recorded")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("AbsencesPage form", () => {
  it("shows what is missing and does not post", async () => {
    const post = capturePost();
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Add absence" }));
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
      "Employee is required.", "Type is required.", "Start date is required.", "End date is required.",
    ]);
    expect(post.calls).toBe(0);
  });

  it("rejects an end date before the start date", async () => {
    const post = capturePost();
    setup();
    await fillForm({ end: "2026-10-04" });
    fireEvent.click(screen.getByRole("button", { name: "Add absence" }));
    expect(screen.getByRole("alert")).toHaveTextContent("End date must be on or after the start date.");
    expect(post.calls).toBe(0);
  });

  it("posts the absence, shows a success toast and clears the form", async () => {
    const post = capturePost();
    setup();
    await fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Add absence" }));
    expect(await screen.findByText("Absence recorded for E1.")).toBeInTheDocument();
    expect(post.body).toEqual({ empCode: "E1", type: "MEDICAL", startDate: "2026-10-05", endDate: "2026-10-07", note: "Flu" });
    expect(screen.getByLabelText("Employee")).toHaveValue("");
  });

  it("shows the ERP error as an alert toast", async () => {
    server.use(http.post(`${api}/absences`, () =>
      HttpResponse.json({ code: "NOT_FOUND", message: "Employee not found", details: [] }, { status: 404 })));
    setup();
    await fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Add absence" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Employee not found");
  });
});
