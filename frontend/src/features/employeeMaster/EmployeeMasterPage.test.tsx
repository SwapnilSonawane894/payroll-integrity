import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { EmployeeMasterPage } from "@/features/employeeMaster/EmployeeMasterPage";
import { server } from "@/test/server";

const api = "http://localhost:3000/api/erp/api";

function renderPage(employees: unknown[] = []) {
  server.use(http.get(`${api}/employees`, () => HttpResponse.json(employees)));
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <EmployeeMasterPage />
      </Providers>
    </SWRConfig>,
  );
}

function fillIdentity() {
  fireEvent.change(screen.getByLabelText("Employee code"), { target: { value: "E9" } });
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Asha Rao" } });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "Ops" } });
}

function capturePost() {
  const state: { body: unknown; calls: number } = { body: undefined, calls: 0 };
  server.use(http.post(`${api}/employees`, async ({ request }) => { state.calls += 1; state.body = await request.json(); return HttpResponse.json({ id: 9 }); }));
  return state;
}

describe("EmployeeMasterPage pay mode", () => {
  it("defaults to Hourly and hides the monthly fields", async () => {
    renderPage();
    expect(screen.getByLabelText("Pay mode")).toHaveValue("HOURLY");
    expect(screen.queryByLabelText("Basic (monthly)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("PF applicable")).not.toBeInTheDocument();
    await screen.findByText("Employee directory is empty");
  });

  it("shows the monthly fields and a live gross when Monthly is chosen, and hides them again for Hourly", async () => {
    renderPage();
    const mode = screen.getByLabelText("Pay mode");
    fireEvent.change(mode, { target: { value: "MONTHLY" } });
    fireEvent.change(screen.getByLabelText("Basic (monthly)"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("HRA (monthly)"), { target: { value: "5000" } });
    fireEvent.change(screen.getByLabelText("Special allowance (monthly)"), { target: { value: "5000" } });
    expect(screen.getByLabelText("PF applicable")).not.toBeChecked();
    expect(screen.getByLabelText("ESIC applicable")).not.toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("Monthly gross: ₹30,000.00");
    fireEvent.change(mode, { target: { value: "HOURLY" } });
    expect(screen.queryByLabelText("Basic (monthly)")).not.toBeInTheDocument();
    await screen.findByText("Employee directory is empty");
  });
});

describe("EmployeeMasterPage validation", () => {
  it("shows what is missing and does not post", async () => {
    const post = capturePost();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Add employee" }));
    const alerts = screen.getAllByRole("alert").map((alert) => alert.textContent);
    expect(alerts).toEqual(["Employee code is required.", "Full name is required.", "Department is required."]);
    expect(post.calls).toBe(0);
    await screen.findByText("Employee directory is empty");
  });

  it("requires Basic for monthly pay and rejects negative amounts", async () => {
    const post = capturePost();
    renderPage();
    fillIdentity();
    fireEvent.change(screen.getByLabelText("Pay mode"), { target: { value: "MONTHLY" } });
    fireEvent.click(screen.getByRole("button", { name: "Add employee" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Basic is required for monthly pay.");
    fireEvent.change(screen.getByLabelText("Basic (monthly)"), { target: { value: "-5" } });
    fireEvent.change(screen.getByLabelText("HRA (monthly)"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add employee" }));
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["Enter a number of 0 or more.", "Enter a number of 0 or more."]);
    expect(post.calls).toBe(0);
    await screen.findByText("Employee directory is empty");
  });
});

describe("EmployeeMasterPage submit", () => {
  it("posts an hourly employee with no monthly amounts", async () => {
    const post = capturePost();
    renderPage();
    fillIdentity();
    fireEvent.click(screen.getByRole("button", { name: "Add employee" }));
    expect(await screen.findByText("Employee added to the ERP master.")).toBeInTheDocument();
    expect(post.body).toEqual({
      empCode: "E9", fullName: "Asha Rao", department: "Ops", salaryMode: "HOURLY",
      basicMonthly: null, hraMonthly: null, specialAllowanceMonthly: null, pfApplicable: false, esicApplicable: false,
    });
    expect(screen.getByLabelText("Employee code")).toHaveValue("");
  });

  it("posts a monthly employee with the entered amounts and statutory flags", async () => {
    const post = capturePost();
    renderPage();
    fillIdentity();
    fireEvent.change(screen.getByLabelText("Pay mode"), { target: { value: "MONTHLY" } });
    fireEvent.change(screen.getByLabelText("Basic (monthly)"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("HRA (monthly)"), { target: { value: "5000" } });
    fireEvent.click(screen.getByLabelText("PF applicable"));
    fireEvent.click(screen.getByRole("button", { name: "Add employee" }));
    await waitFor(() => expect(post.calls).toBe(1));
    expect(post.body).toEqual({
      empCode: "E9", fullName: "Asha Rao", department: "Ops", salaryMode: "MONTHLY",
      basicMonthly: 20000, hraMonthly: 5000, specialAllowanceMonthly: null, pfApplicable: true, esicApplicable: false,
    });
  });
});

describe("EmployeeMasterPage directory", () => {
  it("shows mode, basic, HRA, special and gross, with dashes where there is no profile", async () => {
    renderPage([
      { id: 1, empCode: "E1", fullName: "Monthly Person", department: "Ops", salaryMode: "MONTHLY", basicMonthly: 20000, hraMonthly: 5000, specialAllowanceMonthly: null, pfApplicable: true, esicApplicable: false },
      { id: 2, empCode: "E2", fullName: "Hourly Person", department: "Ops", salaryMode: "HOURLY", basicMonthly: null, hraMonthly: null, specialAllowanceMonthly: null, pfApplicable: false, esicApplicable: false },
      { id: 3, empCode: "E3", fullName: "Old Response", department: "Ops" },
    ]);
    await screen.findByText("Monthly Person");
    for (const name of ["Mode", "Basic", "HRA", "Special", "Gross"]) {
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
    }
    const rows = screen.getAllByRole("row");
    const monthly = within(rows[1]);
    expect(monthly.getByText("Monthly")).toBeInTheDocument();
    expect(monthly.getByText("₹20,000.00")).toBeInTheDocument();
    expect(monthly.getByText("₹5,000.00")).toBeInTheDocument();
    expect(monthly.getByText("₹25,000.00")).toBeInTheDocument();
    expect(monthly.getAllByText("—")).toHaveLength(1);
    expect(within(rows[2]).getByText("Hourly")).toBeInTheDocument();
    expect(within(rows[2]).getAllByText("—")).toHaveLength(4);
    expect(within(rows[3]).getAllByText("—")).toHaveLength(5);
  });
});
