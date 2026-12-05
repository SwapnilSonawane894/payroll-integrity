import type { Timesheet } from "@/lib/types";
import { payrollNoteFor } from "@/features/roster/payrollNote";

// A spreadsheet runs a cell as a formula when it starts with one of these (tab and CR are included as OWASP advises).
const FORMULA_START = /^[=+\-@\t\r]/;
// Plain numbers such as "-120.50" are safe, so numeric text from the ERP is not altered.
const PLAIN_NUMBER = /^[+-]?\d+(\.\d+)?$/;

export type CsvValue = string | number | boolean | null | undefined;

export const ROSTER_CSV_HEADERS = [
  "Employee code", "Employee name", "Shift date", "First in", "Last out", "Total hours",
  "Missing out punch", "Imputed hours", "Attribution", "Approval status", "Device", "Payroll note",
] as const;

/** One CSV cell: formula-looking text is prefixed with a single quote, then quoted if it holds a comma, quote or line break. */
export function csvCell(value: CsvValue): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && FORMULA_START.test(text) && !PLAIN_NUMBER.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180 style: header row, CRLF line breaks. */
export function csvDocument(headers: readonly string[], rows: CsvValue[][]): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Raw ERP values (statuses are not humanised) plus a Payroll note for unregistered PINs. */
export function rosterCsv(rows: Timesheet[]): string {
  return csvDocument(ROSTER_CSV_HEADERS, rows.map((row) => [
    row.empCode, row.empName, row.shiftDate, row.firstIn, row.lastOut, row.totalHours,
    row.missingOutPunch, row.imputedHours, row.attribution, row.approvalStatus, row.deviceSn, payrollNoteFor(row.empName),
  ]));
}

export function rosterFilename(month: string): string {
  return month ? `roster-${month}.csv` : "roster-all-months.csv";
}
