import { describe, expect, it } from "vitest";
import { ABSENCE_TYPES, absenceTypeLabel, formatIsoDate, isAbsenceType } from "@/features/absences/absenceTypes";

describe("absenceTypeLabel", () => {
  it("has a human label for each type", () => {
    expect(ABSENCE_TYPES.map(absenceTypeLabel)).toEqual(["Vacation", "Medical", "Personal", "Operational closure"]);
  });
  it("shows an unknown type readably and a blank one as a dash", () => {
    expect(absenceTypeLabel("STUDY_LEAVE")).toBe("study leave");
    expect(absenceTypeLabel("")).toBe("—");
  });
  it("recognises only the four types", () => {
    expect(isAbsenceType("MEDICAL")).toBe(true);
    expect(isAbsenceType("medical")).toBe(false);
    expect(isAbsenceType("")).toBe(false);
  });
});

describe("formatIsoDate", () => {
  it("formats a date-only value with the locale", () => {
    expect(formatIsoDate("2026-10-24", "en-US")).toBe("Oct 24, 2026");
  });
  it("leaves text that is not a date unchanged", () => {
    expect(formatIsoDate("soon", "en-US")).toBe("soon");
  });
});
