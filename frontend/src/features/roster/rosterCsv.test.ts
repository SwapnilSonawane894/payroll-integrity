import { describe, expect, it } from "vitest";
import type { Timesheet } from "@/lib/types";
import { ROSTER_CSV_HEADERS, csvCell, rosterCsv, rosterFilename } from "@/features/roster/rosterCsv";

describe("csvCell", () => {
  it("leaves plain text alone and empties null and undefined", () => {
    expect(csvCell("Asha")).toBe("Asha");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });
  it("quotes cells with commas, quotes or line breaks and doubles inner quotes", () => {
    expect(csvCell("Rao, Asha")).toBe('"Rao, Asha"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell("line1\r\nline2")).toBe('"line1\r\nline2"');
  });
  it("prefixes text that starts like a formula with a single quote", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+SUM(A1)")).toBe("'+SUM(A1)");
    expect(csvCell("-2+3")).toBe("'-2+3");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("\tcmd")).toBe("'\tcmd");
  });
  it("guards first, then quotes", () => {
    expect(csvCell("=A1,B1")).toBe(`"'=A1,B1"`);
  });
  it("does not alter numbers or booleans, including negative numbers", () => {
    expect(csvCell(8.5)).toBe("8.5");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(true)).toBe("true");
    expect(csvCell(false)).toBe("false");
  });
  it("does not prefix a minus sign inside the text", () => {
    expect(csvCell("EMP-01")).toBe("EMP-01");
  });
});

const row = (overrides: Partial<Timesheet>): Timesheet => ({
  empCode: "E1", empName: "Asha Rao", shiftDate: "2026-10-24", firstIn: "2026-10-24T09:00:00", lastOut: null,
  totalHours: 8, missingOutPunch: true, imputedHours: 4, attribution: "SUSPECTED_TAMPERING",
  approvalStatus: "PENDING_SUPERVISOR_APPROVAL", deviceSn: "TERM-01", ...overrides,
});

describe("rosterCsv", () => {
  it("writes a header row and one CRLF-terminated line per entry, with raw ERP values", () => {
    const lines = rosterCsv([row({})]).split("\r\n");
    expect(lines[0]).toBe(ROSTER_CSV_HEADERS.join(","));
    expect(lines[1]).toBe("E1,Asha Rao,2026-10-24,2026-10-24T09:00:00,,8,true,4,SUSPECTED_TAMPERING,PENDING_SUPERVISOR_APPROVAL,TERM-01");
    expect(lines[2]).toBe("");
    expect(lines).toHaveLength(3);
  });
  it("writes just the header when there are no entries", () => {
    expect(rosterCsv([])).toBe(`${ROSTER_CSV_HEADERS.join(",")}\r\n`);
  });
  it("escapes names with commas and neutralises formulas in text fields", () => {
    const csv = rosterCsv([row({ empName: "Rao, Asha", attribution: "=HYPERLINK(\"http://x\")", deviceSn: null })]);
    const line = csv.split("\r\n")[1];
    expect(line).toContain('"Rao, Asha"');
    expect(line).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(line.endsWith(",")).toBe(true);
  });
});

describe("rosterFilename", () => {
  it("names the file after the month", () => {
    expect(rosterFilename("2026-10")).toBe("roster-2026-10.csv");
    expect(rosterFilename("")).toBe("roster-all-months.csv");
  });
});
