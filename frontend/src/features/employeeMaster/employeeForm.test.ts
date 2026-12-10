import { describe, expect, it } from "vitest";
import type { Employee } from "@/lib/types";
import { EMPLOYEE_LIMITS, EMPTY_EMPLOYEE_FORM, monthlyGross, parseAmount, toEmployeeRow, validateEmployeeForm, type EmployeeFormState } from "@/features/employeeMaster/employeeForm";

const hourly: EmployeeFormState = { ...EMPTY_EMPLOYEE_FORM, empCode: "E9", fullName: "Asha Rao", department: "Ops" };
const monthly: EmployeeFormState = { ...hourly, salaryMode: "MONTHLY", basic: "20000", hra: "5000", special: "5000", pfApplicable: true, esicApplicable: false };

describe("parseAmount", () => {
  it("reads blank, valid and invalid amounts", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("  ")).toBeNull();
    expect(parseAmount("0")).toBe(0);
    expect(parseAmount("1250.75")).toBe(1250.75);
    expect(parseAmount("-1")).toBe("invalid");
    expect(parseAmount("abc")).toBe("invalid");
  });
});

describe("monthlyGross", () => {
  it("adds basic, HRA and special allowance, counting blanks and invalid values as 0", () => {
    expect(monthlyGross(monthly)).toBe(30000);
    expect(monthlyGross({ basic: "20000", hra: "", special: "x" })).toBe(20000);
  });
});

describe("validateEmployeeForm", () => {
  it("defaults to hourly and needs only the three identity fields", () => {
    expect(EMPTY_EMPLOYEE_FORM.salaryMode).toBe("HOURLY");
    const result = validateEmployeeForm(hourly);
    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({
      empCode: "E9", fullName: "Asha Rao", department: "Ops", salaryMode: "HOURLY",
      basicMonthly: null, hraMonthly: null, specialAllowanceMonthly: null, pfApplicable: false, esicApplicable: false,
    });
  });
  it("ignores monthly values entered before switching back to hourly", () => {
    const result = validateEmployeeForm({ ...monthly, salaryMode: "HOURLY" });
    expect(result.payload).toMatchObject({ salaryMode: "HOURLY", basicMonthly: null, pfApplicable: false });
  });
  it("builds a monthly payload, with blank HRA and special allowance as null", () => {
    expect(validateEmployeeForm(monthly).payload).toMatchObject({ salaryMode: "MONTHLY", basicMonthly: 20000, hraMonthly: 5000, specialAllowanceMonthly: 5000, pfApplicable: true, esicApplicable: false });
    expect(validateEmployeeForm({ ...monthly, hra: "", special: "" }).payload).toMatchObject({ basicMonthly: 20000, hraMonthly: null, specialAllowanceMonthly: null });
  });
  it("requires the three identity fields and trims them", () => {
    const empty = validateEmployeeForm(EMPTY_EMPLOYEE_FORM);
    expect(empty.payload).toBeNull();
    expect(empty.errors).toEqual({ empCode: "Employee code is required.", fullName: "Full name is required.", department: "Department is required." });
    expect(validateEmployeeForm({ ...hourly, fullName: "  Asha  " }).payload?.fullName).toBe("Asha");
  });
  it("enforces the backend length limits", () => {
    const result = validateEmployeeForm({ ...hourly, empCode: "x".repeat(EMPLOYEE_LIMITS.empCode + 1) });
    expect(result.errors.empCode).toBe("Employee code must be at most 24 characters.");
    expect(validateEmployeeForm({ ...hourly, empCode: "x".repeat(EMPLOYEE_LIMITS.empCode) }).payload).not.toBeNull();
  });
  it("requires Basic for monthly pay and numbers of 0 or more", () => {
    expect(validateEmployeeForm({ ...monthly, basic: "" }).errors.basic).toBe("Basic is required for monthly pay.");
    const bad = validateEmployeeForm({ ...monthly, basic: "-5", hra: "abc", special: "-0.5" });
    expect(bad.payload).toBeNull();
    expect(bad.errors).toEqual({ basic: "Enter a number of 0 or more.", hra: "Enter a number of 0 or more.", special: "Enter a number of 0 or more." });
    expect(validateEmployeeForm({ ...monthly, basic: "0" }).payload).not.toBeNull();
  });
});

describe("toEmployeeRow", () => {
  const base: Employee = { id: 1, empCode: "E1", fullName: "A", department: "Ops" };
  it("computes gross for monthly employees only", () => {
    expect(toEmployeeRow({ ...base, salaryMode: "MONTHLY", basicMonthly: 20000, hraMonthly: 5000, specialAllowanceMonthly: null }).gross).toBe(25000);
    expect(toEmployeeRow({ ...base, salaryMode: "HOURLY" }).gross).toBeNull();
    expect(toEmployeeRow(base).gross).toBeNull();
  });
});
