import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { severityColor } from "@/app/(ai)/_components/AnomalyChart";

describe("AnomalyChart colours", () => {
  it("maps severities to CSS variables", () => {
    expect(severityColor("Critical")).toBe("var(--chart-red)");
    expect(severityColor("medium")).toBe("var(--chart-orange)");
    expect(severityColor("Low")).toBe("var(--chart-cyan)");
    expect(severityColor("unknown")).toBe("var(--chart-gray)");
  });

  it("contains no hex colour literals", () => {
    const source = readFileSync(resolve(process.cwd(), "src/app/(ai)/_components/AnomalyChart.tsx"), "utf8");
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
