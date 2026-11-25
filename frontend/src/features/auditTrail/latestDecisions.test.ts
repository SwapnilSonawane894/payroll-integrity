import { describe, expect, it } from "vitest";
import type { AuditDecision } from "@/lib/types";
import { latestDecisionIdByTarget } from "@/features/auditTrail/latestDecisions";

function decision(id: number, decidedAt: string): AuditDecision {
  return { id, targetType: "OVERTIME", targetId: "E1:2026-10-01", decision: "APPROVED", supervisorId: "s", resolutionNote: null, featureVectorJson: null, decidedAt };
}

describe("latestDecisionIdByTarget", () => {
  it("picks the highest id even when an earlier id has the later timestamp", () => {
    const map = latestDecisionIdByTarget([decision(1, "2026-10-02T10:00:00Z"), decision(2, "2026-10-01T10:00:00Z")]);
    expect(map.get("OVERTIME:E1:2026-10-01")).toBe(2);
  });
});
