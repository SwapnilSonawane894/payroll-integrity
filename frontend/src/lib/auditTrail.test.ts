import { describe, expect, it } from "vitest";
import { latestDecisionByTarget } from "@/lib/auditTrail";
import type { AuditDecision } from "@/lib/types";

function decision(id: number, targetId: string, decidedAt: string): AuditDecision {
  return {
    id,
    targetType: "OVERTIME",
    targetId,
    decision: "APPROVED",
    supervisorId: "admin",
    resolutionNote: null,
    featureVectorJson: null,
    decidedAt,
  };
}

describe("audit trail latest governs", () => {
  it("selects the latest decision by highest id, not timestamp", () => {
    const data = [
      decision(3, "EMP-A:2026-10-24", "2026-10-25T12:00:00Z"),
      decision(1, "EMP-A:2026-10-24", "2026-10-25T14:00:00Z"),
      decision(2, "EMP-B:2026-10-24", "2026-10-25T10:00:00Z"),
    ];
    const latest = latestDecisionByTarget(data);
    expect(latest.get("OVERTIME:EMP-A:2026-10-24")).toBe(0);
    expect(latest.get("OVERTIME:EMP-B:2026-10-24")).toBe(2);
  });

  it("handles empty input", () => {
    expect(latestDecisionByTarget([]).size).toBe(0);
  });
});
