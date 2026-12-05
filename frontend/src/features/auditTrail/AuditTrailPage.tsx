"use client";

import { useMemo } from "react";
import { useAppConfig } from "@/app/providers";
import { erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { AuditDecision } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { ErrorPanel, EmptyState, LoadingState, PageHeader } from "@/components/ui/PageStates";
import { latestDecisionIdByTarget } from "@/features/auditTrail/latestDecisions";
import { auditDecisionListSchema } from "@/lib/schemas";
import { pluralize } from "@/features/shared/format";

export function AuditTrailPage() {
  const config = useAppConfig();
  const { data, error, isLoading, mutate } = useErpResource<AuditDecision[]>(erpRoutes.auditDecisions, auditDecisionListSchema);
  const latest = useMemo(() => latestDecisionIdByTarget(data ?? []), [data]);
  return <main className="page-wrap">
    <PageHeader eyebrow="Decision history" title="Audit trail" description="An append-only record of supervisor decisions. The latest entry governs each target; earlier entries remain visible." />
    {isLoading ? <LoadingState rows={5} /> : error ? <ErrorPanel error={error} retry={() => { void mutate(); }} /> : !data?.length ? <div className="panel"><EmptyState title="No decisions recorded" detail="Approved and rejected decisions will appear here in the order returned by the ERP." /></div> :
      <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Full decision history</h2><span className="panel-caption">{pluralize(data.length, "append-only entry", "append-only entries")}</span></div><div className="table-wrap"><table><thead><tr><th>Decision time</th><th>Target</th><th>Decision</th><th>Supervisor</th><th>Resolution note</th><th>State</th></tr></thead><tbody>{data.map((item) => <tr key={item.id}><td className="mono">{formatDateTime(item.decidedAt, config.locale, config.timeZone)}</td><td><span className="status-pill">{item.targetType}</span><div className="mono muted">{item.targetId}</div></td><td><strong>{item.decision}</strong></td><td>{item.supervisorId}</td><td>{item.resolutionNote || "—"}</td><td>{latest.get(`${item.targetType}:${item.targetId}`) === item.id ? <span className="status-pill">Latest governs</span> : <span className="small muted">Superseded; retained</span>}</td></tr>)}</tbody></table></div></section>}
  </main>;
}
