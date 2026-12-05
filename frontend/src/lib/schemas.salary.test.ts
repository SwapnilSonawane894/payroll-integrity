import { describe, expect, it } from "vitest";
import { employeeSchema, payslipSchema } from "@/lib/schemas";

const oldEmployee = { id: 1, empCode: "E1", fullName: "Asha Rao", department: "Ops" };
const newEmployee = { ...oldEmployee, salaryMode: "MONTHLY", basicMonthly: 20000, hraMonthly: 5000, specialAllowanceMonthly: null, pfApplicable: true, esicApplicable: false };

const oldPayslip = {
  empCode: "E1", empName: "Asha", periodCode: "2026-10", totalRegularHours: 160, totalApprovedOvertime: 4,
  suppressedFraudOvertime: 0, pendingAuditOvertime: 1, grossSalary: 1000, pfDeduction: 100, esicDeduction: 10,
  professionalTax: 5, netSalary: 885,
};
const newPayslip = {
  ...oldPayslip, salaryMode: "MONTHLY", paidDays: 26, lopDays: "2", basicEarned: "15000.50", hraEarned: 5000,
  specialEarned: null, overtimePay: 1200, employerPf: "1800", employerEsic: null,
};

describe("employee salary profile fields", () => {
  it("still parses an old response without them", () => {
    expect(employeeSchema.safeParse(oldEmployee).success).toBe(true);
  });
  it("parses the new fields, including null amounts", () => {
    const result = employeeSchema.safeParse(newEmployee);
    expect(result.success && result.data).toMatchObject({ salaryMode: "MONTHLY", basicMonthly: 20000, specialAllowanceMonthly: null, pfApplicable: true });
  });
  it("accepts null for every new field", () => {
    const nulls = { ...oldEmployee, salaryMode: null, basicMonthly: null, hraMonthly: null, specialAllowanceMonthly: null, pfApplicable: null, esicApplicable: null };
    expect(employeeSchema.safeParse(nulls).success).toBe(true);
  });
  it("rejects wrong types and an unknown mode", () => {
    expect(employeeSchema.safeParse({ ...newEmployee, basicMonthly: "20000" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...newEmployee, pfApplicable: "yes" }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...newEmployee, salaryMode: "WEEKLY" }).success).toBe(false);
  });
  it("still rejects a missing required field", () => {
    expect(employeeSchema.safeParse({ id: 1, empCode: "E1" }).success).toBe(false);
  });
});

describe("payslip salary fields", () => {
  it("still parses an old response without them", () => {
    expect(payslipSchema.safeParse(oldPayslip).success).toBe(true);
  });
  it("parses numbers, numeric text and nulls in the new fields", () => {
    const result = payslipSchema.safeParse(newPayslip);
    expect(result.success && result.data).toMatchObject({ paidDays: 26, lopDays: "2", basicEarned: "15000.50", specialEarned: null, employerPf: "1800" });
  });
  it("accepts null for every new field", () => {
    const nulls = { ...oldPayslip, salaryMode: null, paidDays: null, lopDays: null, basicEarned: null, hraEarned: null, specialEarned: null, overtimePay: null, employerPf: null, employerEsic: null };
    expect(payslipSchema.safeParse(nulls).success).toBe(true);
  });
  it("rejects a boolean or an object in a new field", () => {
    expect(payslipSchema.safeParse({ ...newPayslip, paidDays: true }).success).toBe(false);
    expect(payslipSchema.safeParse({ ...newPayslip, overtimePay: {} }).success).toBe(false);
  });
});
