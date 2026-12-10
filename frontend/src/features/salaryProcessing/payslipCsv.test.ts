import { describe, expect, it } from "vitest";
import type { Payslip } from "@/lib/types";
import { PAYSLIP_CSV_HEADERS, payslipCsv, payslipFilename } from "@/features/salaryProcessing/payslipCsv";

const slip = (overrides: Partial<Payslip> = {}): Payslip => ({
  empCode: "E1", empName: "Asha Rao", periodCode: "2026-10", totalRegularHours: 160, totalApprovedOvertime: 4,
  suppressedFraudOvertime: 0, pendingAuditOvertime: 1, grossSalary: 21000, pfDeduction: 1500, esicDeduction: 150,
  professionalTax: 200, netSalary: 18000, ...overrides,
});

describe("payslipCsv", () => {
  it("writes one header with every column and CRLF line breaks", () => {
    const csv = payslipCsv([slip()]);
    expect(csv.endsWith("\r\n")).toBe(true);
    const [header, line] = csv.split("\r\n");
    expect(header).toBe(PAYSLIP_CSV_HEADERS.join(","));
    expect(PAYSLIP_CSV_HEADERS).toHaveLength(21);
    expect(line.split(",")).toHaveLength(21);
  });
  it("exports missing new fields as empty cells", () => {
    const line = payslipCsv([slip()]).split("\r\n")[1];
    expect(line).toBe("E1,Asha Rao,2026-10,,160,4,0,1,,,,,,,21000,1500,150,,,200,18000");
  });
  it("exports new fields as the ERP sent them, numeric text untouched", () => {
    const line = payslipCsv([slip({ salaryMode: "MONTHLY", paidDays: 26, lopDays: "2", basicEarned: "15000.50", hraEarned: -120.5, employerEsic: null })]).split("\r\n")[1];
    expect(line).toBe("E1,Asha Rao,2026-10,MONTHLY,160,4,0,1,26,2,15000.50,-120.5,,,21000,1500,150,,,200,18000");
  });
  it("quotes names with commas and neutralises formulas", () => {
    const line = payslipCsv([slip({ empName: "Rao, Asha", salaryMode: "=cmd" })]).split("\r\n")[1];
    expect(line.startsWith('E1,"Rao, Asha",2026-10')).toBe(true);
    expect(line).toContain(",'=cmd,");
  });
  it("names the file after the period", () => {
    expect(payslipFilename("2026-10")).toBe("payslips-2026-10.csv");
  });
});
