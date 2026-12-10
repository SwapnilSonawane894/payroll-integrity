"use client";

import { useState } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type {
  AuditDecision,
  AuditDecisionInput,
  AuditQueueItem,
  Decision,
  GhostReconciliation,
  OvertimeRecord,
} from "@/lib/types";
import { LoadingState, ErrorPanel, EmptyState, Metric } from "@/components/ui/PageStates";
import { useToast } from "@/components/ui/Toast";
import { OvertimeApprover } from "@/app/(payroll)/_components/OvertimeApprover";
import { page } from "@/features/shared/page";
import { auditDecisionListSchema, auditQueueListSchema, ghostReconciliationSchema, overtimeRecordListSchema } from "@/lib/schemas";

export function FraudReviewPage() {
  const config = useAppConfig();
  const queue = useErpResource<AuditQueueItem[]>(erpRoutes.auditQueue, auditQueueListSchema);
  const overtime = useErpResource<OvertimeRecord[]>(erpRoutes.overtime, overtimeRecordListSchema);
  const ghost = useErpResource<GhostReconciliation>(erpRoutes.ghostAnalysis, ghostReconciliationSchema);
  const decisions = useErpResource<AuditDecision[]>(erpRoutes.auditDecisions, auditDecisionListSchema);
  const [busyId, setBusyId] = useState<string | null>(null);
  const toast = useToast();
  async function decide(record: OvertimeRecord, decision: Decision, resolutionNote: string) {
    const targetId = `${record.empCode}:${record.shiftDate}`;
    setBusyId(targetId);
    try {
      const input: AuditDecisionInput = { targetType: "OVERTIME", targetId, decision, resolutionNote };
      await apiPost<AuditDecision>(erpRoutes.auditDecisions, input);
      await Promise.all([overtime.mutate(), queue.mutate(), decisions.mutate()]);
      toast.success(`${decision === "APPROVED" ? "Approval" : "Rejection"} recorded for ${targetId}.`);
    } catch (error) { toast.error(displayApiError(error)); }
    finally { setBusyId(null); }
  }
  const anyLoading = queue.isLoading || overtime.isLoading || ghost.isLoading || decisions.isLoading;
  const anyError = queue.error || overtime.error || ghost.error || decisions.error;
  const retry = () => { void Promise.all([queue.mutate(), overtime.mutate(), ghost.mutate(), decisions.mutate()]); };
  return <main className="page-wrap">{page("Review queue", "Fraud review", "Inspect flagged overtime, sensor context and biometric reconciliation signals before recording a decision.")}
    {anyLoading ? <LoadingState rows={6} /> : anyError ? <ErrorPanel error={anyError} retry={retry} /> : <div className="section-grid">
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Human review queue</h2><span className="panel-caption">{queue.data?.length ?? 0} items · decisions remain append-only</span></div>{!queue.data?.length ? <EmptyState title="Queue is clear" detail="No audit queue items were returned by the ERP." /> : <div className="table-wrap"><table><thead><tr><th>Employee / shift</th><th>Anomaly</th><th>Urgency</th><th>Uncertainty</th><th>Feature summary</th><th>Feature vector</th></tr></thead><tbody>{queue.data.map((item) => <tr key={`${item.targetType}:${item.targetId}`}><td><strong>{item.empName}</strong><div className="mono muted">{item.empCode} · {item.shiftDate}</div></td><td>{item.anomalyKind}</td><td><span className="status-pill">{item.urgency}</span></td><td className="mono">{item.uncertaintyScore}</td><td>{item.featureSummary}</td><td><details><summary className="small">Inspect</summary><pre className="mono" style={{ whiteSpace: "pre-wrap" }}>{item.featureVectorJson}</pre></details></td></tr>)}</tbody></table></div>}</section>
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Overtime decisions</h2><span className="panel-caption">Six operational statuses shown as human labels</span></div>{overtime.data?.length ? <OvertimeApprover records={overtime.data} onDecision={decide} busyId={busyId} locale={config.locale} /> : <EmptyState title="No overtime claims" detail="No overtime analysis records were returned." />}</section>
      <section className="panel span-6"><div className="panel-heading"><h2 className="panel-title">Ghost reconciliation</h2><span className="panel-caption">Risk {ghost.data?.riskLevel ?? "—"}</span></div><div className="panel-body">{ghost.data && <><Metric label="Terminal punches evaluated" value={ghost.data.totalTerminalPunchesEvaluated} /><hr className="divider" /><div className="small muted">Shadow biometric pins</div><p className="mono">{ghost.data.shadowBiometricPins.join(", ") || "None reported"}</p><div className="small muted">Ghost employee codes</div><p className="mono">{ghost.data.ghostEmployeeCodes.join(", ") || "None reported"}</p><div className="small muted">Non-biometric punches</div><p>{ghost.data.nonBiometricPunches.length} reported</p></>}</div></section>
      <section className="panel-white span-6"><div className="panel-heading"><h2 className="panel-title">Non-biometric signals</h2><span className="panel-caption">Source: ghost analysis</span></div>{ghost.data?.nonBiometricPunches.length ? <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Device time</th><th>Channel</th></tr></thead><tbody>{ghost.data.nonBiometricPunches.map((punch, index) => <tr key={`${punch.empCode}-${punch.devTime}-${index}`}><td>{punch.empName}<div className="mono muted">{punch.empCode}</div></td><td className="mono">{punch.devTime}</td><td>{punch.channel}</td></tr>)}</tbody></table></div> : <EmptyState title="No non-biometric punches" detail="The analysis returned no non-biometric punch records." />}</section>
    </div>}
  </main>;
}
