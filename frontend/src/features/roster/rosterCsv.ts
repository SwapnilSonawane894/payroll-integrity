import type { Timesheet } from "@/lib/types";

// A spreadsheet runs a cell as a formula when it starts with one of these (tab and CR are included as OWASP advises).
const FORMULA_START = /^[=+\-@\t\r]/;

export const ROSTER_CSV_HEADERS = [
  "Employee code", "Employee name", "Shift date", "First in", "Last out", "Total hours",
  "Missing out punch", "Imputed hours", "Attribution", "Approval status", "Device",
] as const;

/** One CSV cell: formula-looking text is prefixed with a single quote, then quoted if it holds a comma, quote or line break. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180 style: header row, CRLF line breaks, raw ERP values (statuses are not humanised). */
export function rosterCsv(rows: Timesheet[]): string {
  const lines = [ROSTER_CSV_HEADERS.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push([
      row.empCode, row.empName, row.shiftDate, row.firstIn, row.lastOut, row.totalHours,
      row.missingOutPunch, row.imputedHours, row.attribution, row.approvalStatus, row.deviceSn,
    ].map(csvCell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

export function rosterFilename(month: string): string {
  return month ? `roster-${month}.csv` : "roster-all-months.csv";
}
