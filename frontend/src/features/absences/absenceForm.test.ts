import { describe, expect, it } from "vitest";
import { EMPTY_ABSENCE_FORM, isIsoDate, validateAbsenceForm, type AbsenceFormState } from "@/features/absences/absenceForm";

const valid: AbsenceFormState = { empCode: "E1", type: "MEDICAL", startDate: "2026-10-05", endDate: "2026-10-07", note: "Flu" };

describe("isIsoDate", () => {
  it("accepts real dates only", () => {
    expect(isIsoDate("2026-10-05")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("05/10/2026")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});

describe("validateAbsenceForm", () => {
  it("builds the payload with a trimmed note", () => {
    const result = validateAbsenceForm({ ...valid, note: "  Flu  " });
    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({ empCode: "E1", type: "MEDICAL", startDate: "2026-10-05", endDate: "2026-10-07", note: "Flu" });
  });
  it("leaves the note out when blank", () => {
    const result = validateAbsenceForm({ ...valid, note: "   " });
    expect(result.payload).toEqual({ empCode: "E1", type: "MEDICAL", startDate: "2026-10-05", endDate: "2026-10-07" });
    expect(result.payload).not.toHaveProperty("note");
  });
  it("accepts a one-day absence (end equals start)", () => {
    expect(validateAbsenceForm({ ...valid, endDate: "2026-10-05" }).payload).not.toBeNull();
  });
  it("requires employee, type, start and end", () => {
    const result = validateAbsenceForm(EMPTY_ABSENCE_FORM);
    expect(result.payload).toBeNull();
    expect(result.errors).toEqual({
      empCode: "Employee is required.", type: "Type is required.",
      startDate: "Start date is required.", endDate: "End date is required.",
    });
  });
  it("rejects an end date before the start date", () => {
    const result = validateAbsenceForm({ ...valid, endDate: "2026-10-04" });
    expect(result.payload).toBeNull();
    expect(result.errors).toEqual({ endDate: "End date must be on or after the start date." });
  });
  it("rejects an unknown type and malformed dates", () => {
    expect(validateAbsenceForm({ ...valid, type: "HOLIDAY" }).errors.type).toBe("Choose a valid type.");
    const bad = validateAbsenceForm({ ...valid, startDate: "2026-02-30", endDate: "x" });
    expect(bad.errors).toEqual({ startDate: "Enter a valid start date.", endDate: "Enter a valid end date." });
  });
});
