import type { AuditDecision } from "@/lib/types";

export function latestDecisionByTarget(
  decisions: AuditDecision[],
): Map<string, number> {
  const result = new Map<string, number>();
  decisions.forEach((decision, index) => {
    const key = `${decision.targetType}:${decision.targetId}`;
    const existingIndex = result.get(key);
    if (existingIndex === undefined || decision.id >= decisions[existingIndex].id) {
      result.set(key, index);
    }
  });
  return result;
}
