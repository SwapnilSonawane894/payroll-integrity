import { describe, expect, it } from "vitest";
import { severityVar } from "@/app/(ai)/_components/AnomalyChart";

describe("AnomalyChart colours", () => {
  it("uses CSS variables for severity colours instead of hardcoded hex", () => {
    expect(severityVar("Critical")).toBe("var(--chart-red)");
    expect(severityVar("High")).toBe("var(--chart-red)");
    expect(severityVar("Medium")).toBe("var(--chart-orange)");
    expect(severityVar("Low")).toBe("var(--chart-cyan)");
    expect(severityVar("Unknown")).toBe("var(--chart-gray)");
  });

  it("never returns a hardcoded hex colour", () => {
    for (const label of ["Critical", "High", "Severe", "Medium", "Moderate", "Low", "Minor", "Other"]) {
      expect(severityVar(label).startsWith("#")).toBe(false);
    }
  });
});
