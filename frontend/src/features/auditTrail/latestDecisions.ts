import type { AuditDecision } from "@/lib/types";

/** Decisions are append-only; for each target the highest id governs, never the timestamp. */
export function latestDecisionIdByTarget(decisions: AuditDecision[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const decision of decisions) {
    const key = `${decision.targetType}:${decision.targetId}`;
    const current = latest.get(key);
    if (current === undefined || decision.id > current) latest.set(key, decision.id);
  }
  return latest;
}
