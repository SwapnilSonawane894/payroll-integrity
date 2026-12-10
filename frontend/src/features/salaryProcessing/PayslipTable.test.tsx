import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Payslip } from "@/lib/types";
import { PayslipTable } from "@/features/salaryProcessing/PayslipTable";

const base: Payslip = {
  empCode: "E1", empName: "Old Response", periodCode: "2026-10", totalRegularHours: 160, totalApprovedOvertime: 4,
  suppressedFraudOvertime: 0, pendingAuditOvertime: 1, grossSalary: 21000, pfDeduction: 1500, esicDeduction: 150,
  professionalTax: 200, netSalary: 18000,
};
const full: Payslip = {
  ...base, empCode: "E2", empName: "New Response", salaryMode: "MONTHLY", paidDays: 26, lopDays: "2",
  basicEarned: "15000.50", hraEarned: 5000, specialEarned: 0, overtimePay: 1200, employerPf: 1800, employerEsic: null,
};

function renderTable() {
  return render(<PayslipTable slips={[base, full]} locale="en-IN" currency="INR" />);
}

describe("PayslipTable", () => {
  it("has the new columns", () => {
    renderTable();
    for (const name of ["Paid days", "LOP days", "Basic", "HRA", "Special", "Overtime pay", "Employer PF", "Employer ESIC"]) {
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
    }
  });

  it("shows a dash in every new column when the ERP leaves the fields out (old response)", () => {
    renderTable();
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]).getAllByText("—")).toHaveLength(8);
  });

  it("formats numbers and numeric text, shows zero as an amount and null as a dash", () => {
    renderTable();
    const row = within(screen.getAllByRole("row")[2]);
    expect(row.getByText("26")).toBeInTheDocument();
    expect(row.getByText("2")).toBeInTheDocument();
    expect(row.getByText("₹15,000.50")).toBeInTheDocument();
    expect(row.getByText("₹5,000.00")).toBeInTheDocument();
    expect(row.getByText("₹0.00")).toBeInTheDocument();
    expect(row.getByText("₹1,200.00")).toBeInTheDocument();
    expect(row.getByText("₹1,800.00")).toBeInTheDocument();
    expect(row.getAllByText("—")).toHaveLength(1);
  });

  it("scrolls sideways inside its wrapper", () => {
    const { container } = renderTable();
    expect(container.querySelector(".table-wrap table")).not.toBeNull();
  });
});
