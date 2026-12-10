const MONTH_PATTERN = /^(\d{4}-\d{2})-\d{2}/;

/**
 * Current month as YYYY-MM in the given time zone.
 * The locale is fixed on purpose: the result must be Gregorian with ASCII digits to match the ERP's ISO dates,
 * whatever display locale the app is configured with.
 */
export function currentMonth(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return year && month ? `${year}-${month}` : "";
}

/** YYYY-MM of an ISO shift date, or "" when the value is not a date. */
export function monthOf(shiftDate: string): string {
  return MONTH_PATTERN.exec(shiftDate)?.[1] ?? "";
}

/** Rows of one month. An empty month means all months. */
export function filterByMonth<T extends { shiftDate: string }>(rows: T[], month: string): T[] {
  if (!month) return rows;
  return rows.filter((row) => monthOf(row.shiftDate) === month);
}

/** Months present in the data, newest first, plus the selected month so the select always shows its value. */
export function monthOptions(rows: Array<{ shiftDate: string }>, selected: string): string[] {
  const months = new Set<string>();
  for (const row of rows) {
    const month = monthOf(row.shiftDate);
    if (month) months.add(month);
  }
  if (selected) months.add(selected);
  return [...months].sort().reverse();
}
