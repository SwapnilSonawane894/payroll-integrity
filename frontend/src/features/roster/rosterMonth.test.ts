import { describe, expect, it } from "vitest";
import { currentMonth, filterByMonth, monthOf, monthOptions } from "@/features/roster/rosterMonth";

describe("currentMonth", () => {
  it("uses the configured time zone, not the machine's", () => {
    const instant = new Date("2026-10-31T20:00:00Z");
    expect(currentMonth("UTC", instant)).toBe("2026-10");
    expect(currentMonth("Asia/Kolkata", instant)).toBe("2026-11");
  });
  it("can be earlier than UTC", () => {
    expect(currentMonth("America/Los_Angeles", new Date("2026-11-01T03:00:00Z"))).toBe("2026-10");
  });
});

describe("monthOf", () => {
  it("reads YYYY-MM from an ISO shift date", () => {
    expect(monthOf("2026-10-24")).toBe("2026-10");
    expect(monthOf("2026-10-24T09:00:00")).toBe("2026-10");
  });
  it("returns an empty string for anything else", () => {
    expect(monthOf("")).toBe("");
    expect(monthOf("24/10/2026")).toBe("");
  });
});

describe("filterByMonth", () => {
  const rows = [{ shiftDate: "2026-10-24", id: 1 }, { shiftDate: "2026-11-03", id: 2 }, { shiftDate: "bad", id: 3 }];
  it("keeps only the chosen month", () => {
    expect(filterByMonth(rows, "2026-10").map((row) => row.id)).toEqual([1]);
    expect(filterByMonth(rows, "2026-11").map((row) => row.id)).toEqual([2]);
    expect(filterByMonth(rows, "2027-01")).toEqual([]);
  });
  it("treats an empty month as all months", () => {
    expect(filterByMonth(rows, "")).toHaveLength(3);
  });
});

describe("monthOptions", () => {
  const rows = [{ shiftDate: "2026-10-24" }, { shiftDate: "2026-11-03" }, { shiftDate: "2026-10-01" }, { shiftDate: "bad" }];
  it("lists distinct months newest first", () => {
    expect(monthOptions(rows, "")).toEqual(["2026-11", "2026-10"]);
  });
  it("always includes the selected month", () => {
    expect(monthOptions(rows, "2026-12")).toEqual(["2026-12", "2026-11", "2026-10"]);
  });
});
