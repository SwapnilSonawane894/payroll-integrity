import { describe, expect, it } from "vitest";
import { UNREGISTERED_PIN_NOTE, isUnregisteredName, payrollNoteFor } from "@/features/roster/payrollNote";

describe("unregistered PIN note", () => {
  it("recognises the Unknown User name regardless of case and spacing", () => {
    expect(isUnregisteredName("Unknown User")).toBe(true);
    expect(isUnregisteredName("  unknown user ")).toBe(true);
  });
  it("does not flag registered or empty names", () => {
    expect(isUnregisteredName("Asha Rao")).toBe(false);
    expect(isUnregisteredName("Unknown Users Ltd")).toBe(false);
    expect(isUnregisteredName(null)).toBe(false);
    expect(isUnregisteredName(undefined)).toBe(false);
  });
  it("gives the payroll note only for unregistered PINs", () => {
    expect(payrollNoteFor("Unknown User")).toBe("Unregistered PIN - not paid");
    expect(UNREGISTERED_PIN_NOTE).toBe("Unregistered PIN - not paid");
    expect(payrollNoteFor("Asha Rao")).toBe("");
  });
});
