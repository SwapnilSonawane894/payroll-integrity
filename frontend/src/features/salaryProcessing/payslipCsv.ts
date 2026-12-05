import type { Payslip } from "@/lib/types";
import { csvDocument } from "@/features/roster/rosterCsv";

export const PAYSLIP_CSV_HEADERS = [
  "Employee code", "Employee name", "Period", "Salary mode", "Regular hours", "Approved overtime hours",
  "Suppressed fraud overtime hours", "Pending audit overtime hours", "Paid days", "LOP days", "Basic earned",
  "HRA earned", "Special earned", "Overtime pay", "Gross salary", "PF deduction", "ESIC deduction",
  "Employer PF", "Employer ESIC", "Professional tax", "Net salary",
] as const;

/** Same rules as the roster export (BOM on download, CRLF, quotes, formula guard); values are exported as the ERP sent them. */
export function payslipCsv(slips: Payslip[]): string {
  return csvDocument(PAYSLIP_CSV_HEADERS, slips.map((slip) => [
    slip.empCode, slip.empName, slip.periodCode, slip.salaryMode, slip.totalRegularHours, slip.totalApprovedOvertime,
    slip.suppressedFraudOvertime, slip.pendingAuditOvertime, slip.paidDays, slip.lopDays, slip.basicEarned,
    slip.hraEarned, slip.specialEarned, slip.overtimePay, slip.grossSalary, slip.pfDeduction, slip.esicDeduction,
    slip.employerPf, slip.employerEsic, slip.professionalTax, slip.netSalary,
  ]));
}

export function payslipFilename(periodCode: string): string {
  return `payslips-${periodCode}.csv`;
}
