import type { Employee, EmployeeInput, SalaryMode } from "@/lib/types";

/** Column limits from the ERP EmployeeDTO (@Size). */
export const EMPLOYEE_LIMITS = { empCode: 24, fullName: 100, department: 50 } as const;

export interface EmployeeFormState {
  empCode: string;
  fullName: string;
  department: string;
  salaryMode: SalaryMode;
  basic: string;
  hra: string;
  special: string;
  pfApplicable: boolean;
  esicApplicable: boolean;
}

export type EmployeeFormField = "empCode" | "fullName" | "department" | "basic" | "hra" | "special";
export type EmployeeFormErrors = Partial<Record<EmployeeFormField, string>>;

export const EMPTY_EMPLOYEE_FORM: EmployeeFormState = {
  empCode: "", fullName: "", department: "", salaryMode: "HOURLY", basic: "", hra: "", special: "",
  pfApplicable: false, esicApplicable: false,
};

/** "" is blank (null); a number of 0 or more is valid; anything else is invalid. */
export function parseAmount(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : "invalid";
}

/** Basic + HRA + special allowance; blank or invalid amounts count as 0. */
export function monthlyGross(form: Pick<EmployeeFormState, "basic" | "hra" | "special">): number {
  return [form.basic, form.hra, form.special].reduce<number>((sum, text) => {
    const amount = parseAmount(text);
    return sum + (typeof amount === "number" ? amount : 0);
  }, 0);
}

export function validateEmployeeForm(form: EmployeeFormState): { errors: EmployeeFormErrors; payload: EmployeeInput | null } {
  const errors: EmployeeFormErrors = {};
  const text = { empCode: form.empCode.trim(), fullName: form.fullName.trim(), department: form.department.trim() };
  const labels = { empCode: "Employee code", fullName: "Full name", department: "Department" } as const;
  for (const key of ["empCode", "fullName", "department"] as const) {
    if (!text[key]) errors[key] = `${labels[key]} is required.`;
    else if (text[key].length > EMPLOYEE_LIMITS[key]) errors[key] = `${labels[key]} must be at most ${EMPLOYEE_LIMITS[key]} characters.`;
  }

  let basic: number | null = null;
  let hra: number | null = null;
  let special: number | null = null;
  if (form.salaryMode === "MONTHLY") {
    const parsed = { basic: parseAmount(form.basic), hra: parseAmount(form.hra), special: parseAmount(form.special) };
    if (parsed.basic === null) errors.basic = "Basic is required for monthly pay.";
    for (const key of ["basic", "hra", "special"] as const) {
      if (parsed[key] === "invalid") errors[key] = "Enter a number of 0 or more.";
    }
    basic = typeof parsed.basic === "number" ? parsed.basic : null;
    hra = typeof parsed.hra === "number" ? parsed.hra : null;
    special = typeof parsed.special === "number" ? parsed.special : null;
  }
  if (Object.keys(errors).length > 0) return { errors, payload: null };

  const monthly = form.salaryMode === "MONTHLY";
  return {
    errors,
    payload: {
      ...text,
      salaryMode: form.salaryMode,
      basicMonthly: basic,
      hraMonthly: hra,
      specialAllowanceMonthly: special,
      pfApplicable: monthly ? form.pfApplicable : false,
      esicApplicable: monthly ? form.esicApplicable : false,
    },
  };
}

export type EmployeeRow = Employee & { gross: number | null };

/** Directory row: gross is shown for monthly employees only. */
export function toEmployeeRow(employee: Employee): EmployeeRow {
  const gross = employee.salaryMode === "MONTHLY"
    ? (employee.basicMonthly ?? 0) + (employee.hraMonthly ?? 0) + (employee.specialAllowanceMonthly ?? 0)
    : null;
  return { ...employee, gross };
}
