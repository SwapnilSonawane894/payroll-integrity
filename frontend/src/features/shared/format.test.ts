import { describe, expect, it } from "vitest";
import { formatErpDateTime, formatMoneyLoose, formatNumberLoose, pluralize, toFiniteNumber } from "@/features/shared/format";

describe("pluralize", () => {
  it("uses the singular for exactly one", () => {
    expect(pluralize(1, "entry", "entries")).toBe("1 entry");
    expect(pluralize(1, "device", "devices")).toBe("1 device");
    expect(pluralize(1, "serial", "serials")).toBe("1 serial");
    expect(pluralize(1, "flag", "flags")).toBe("1 flag");
  });
  it("uses the plural for zero and many", () => {
    expect(pluralize(0, "entry", "entries")).toBe("0 entries");
    expect(pluralize(2, "device", "devices")).toBe("2 devices");
  });
});

describe("toFiniteNumber", () => {
  it("reads numbers and numeric text", () => {
    expect(toFiniteNumber(12.5)).toBe(12.5);
    expect(toFiniteNumber("12.5")).toBe(12.5);
    expect(toFiniteNumber("-3")).toBe(-3);
  });
  it("returns null for anything else", () => {
    expect(toFiniteNumber(null)).toBeNull();
    expect(toFiniteNumber(undefined)).toBeNull();
    expect(toFiniteNumber("")).toBeNull();
    expect(toFiniteNumber("n/a")).toBeNull();
    expect(toFiniteNumber(Number.NaN)).toBeNull();
  });
});

describe("loose formatting", () => {
  it("formats numbers and numeric text as currency", () => {
    expect(formatMoneyLoose(1234.5, "en-IN", "INR")).toBe("₹1,234.50");
    expect(formatMoneyLoose("1234.5", "en-IN", "INR")).toBe("₹1,234.50");
    expect(formatMoneyLoose(0, "en-IN", "INR")).toBe("₹0.00");
  });
  it("shows a dash for missing values and keeps unexpected text visible", () => {
    expect(formatMoneyLoose(null, "en-IN", "INR")).toBe("—");
    expect(formatMoneyLoose(undefined, "en-IN", "INR")).toBe("—");
    expect(formatMoneyLoose("", "en-IN", "INR")).toBe("—");
    expect(formatMoneyLoose("n/a", "en-IN", "INR")).toBe("n/a");
  });
  it("formats day counts", () => {
    expect(formatNumberLoose(26, "en-IN")).toBe("26");
    expect(formatNumberLoose("2.5", "en-IN")).toBe("2.5");
    expect(formatNumberLoose(null, "en-IN")).toBe("—");
  });
});

describe("formatErpDateTime", () => {
  it("shows a zoneless ERP time as the site wall-clock time, with no shift", () => {
    const text = formatErpDateTime("2026-10-24T23:30:00", "en-US", "Asia/Kolkata");
    expect(text).toContain("Oct 24, 2026");
    expect(text).toContain("11:30");
  });
  it("converts a time that carries a zone into the configured time zone", () => {
    const text = formatErpDateTime("2026-10-24T11:30:00Z", "en-US", "Asia/Kolkata");
    expect(text).toContain("5:00");
  });
  it("leaves a zoned time alone without a time zone, and unknown text unchanged", () => {
    expect(formatErpDateTime("2026-10-24T11:30:00Z", "en-US")).toBe("2026-10-24T11:30:00Z");
    expect(formatErpDateTime("not a date", "en-US", "Asia/Kolkata")).toBe("not a date");
  });
});
