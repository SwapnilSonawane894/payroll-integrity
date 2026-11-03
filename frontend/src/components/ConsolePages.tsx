"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import useSWR from "swr";
import { useAppConfig } from "@/app/providers";
import { apiGet, apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type {
  AuditDecision, AuditDecisionInput, AuditQueueItem, Decision, Device, DeviceDashboard, DeviceInput, Employee, EmployeeInput, GhostReconciliation, OvertimeRecord, PayrollAdjustment, PayrollPeriod, PayrollPeriodInput, Payslip, SystemIntegrityReport, Timesheet, TimesheetResolutionInput,
} from "@/lib/types";
import { formatCurrency, formatDateTime, formatHours, minutesToHours } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Feedback, LoadingState, ErrorPanel, EmptyState, Metric, PageHeader } from "@/components/ui/PageStates";
import { AnomalyChart } from "@/app/(ai)/_components/AnomalyChart";
import { FlagTimeline } from "@/app/(ai)/_components/FlagTimeline";
import { OvertimeApprover } from "@/app/(payroll)/_components/OvertimeApprover";
import { TimesheetGrid } from "@/app/(payroll)/_components/TimesheetGrid";
import { DeviceConfigModal } from "@/app/(admin)/_components/DeviceConfigModal";
import { RoleManager } from "@/app/(admin)/_components/RoleManager";
import { UserTable, type UserTableColumn } from "@/components/ui/UserTable";

function page(eyebrow: string, title: string, description: string, actions?: ReactNode) {
  return <PageHeader eyebrow={eyebrow} title={title} description={description} actions={actions} />;
}

const payrollNotice = "PF, ESIC, Professional Tax and the hourly rate are configuration placeholders pending accountant review.";

function PayrollConfigurationNotice() {
  return <div className="banner"><strong>Configuration notice:</strong> {payrollNotice}</div>;
}

export function AiDashboardPage() {
  const config = useAppConfig();
  const report = useErpResource<SystemIntegrityReport>(erpRoutes.systemIntegrity);
  const serials = report.data?.hardwareFleet.device_list ?? [];
  const dashboardKey = report.data ? `device-dashboards:${serials.join("|")}` : null;
  const dashboards = useSWR<DeviceDashboard[]>(dashboardKey, async () => Promise.all(serials.map((sn) => apiGet<DeviceDashboard>(erpRoutes.dashboard(sn)))), {
    refreshInterval: config.pollIntervalMs, revalidateOnFocus: true, shouldRetryOnError: false,
  });
  const allFlags = useMemo(() => (dashboards.data ?? []).flatMap((item) => item.recent_flags).sort((a, b) => b.ts - a.ts), [dashboards.data]);
  if (report.isLoading) return <main className="page-wrap">{page("System overview", "AI dashboard", "A live view of device integrity, anomaly signals and payroll risk.")}<LoadingState rows={6} /></main>;
  if (report.error) return <main className="page-wrap">{page("System overview", "AI dashboard", "A live view of device integrity, anomaly signals and payroll risk.")}<ErrorPanel error={report.error} retry={() => { void report.mutate(); }} /></main>;
  if (!report.data) return <main className="page-wrap">{page("System overview", "AI dashboard", "A live view of device integrity, anomaly signals and payroll risk.")}<div className="panel"><EmptyState /></div></main>;
  const data = report.data;
  return <main className="page-wrap">
    {page("System overview", "AI dashboard", "A live view of device integrity, anomaly signals and payroll risk.")}
    <div className="metric-grid">
      <Metric label="Registered devices" value={data.hardwareFleet.registered_devices} note={`${data.hardwareFleet.device_list.length} serials in active fleet`} />
      <Metric label="Punches ingested" value={data.hardwareFleet.total_punches_ingested.toLocaleString(config.locale)} note={data.hardwareFleet.live_ingestion_active ? "Live ingestion active" : "Live ingestion inactive"} />
      <Metric label="Anomalies detected" value={data.aiTrustSummary.total_anomalies_detected.toLocaleString(config.locale)} note={`Report latency ${data.latencyMs} ms`} />
      <Metric label="Quarantined overtime" value={data.payrollRiskSummary.quarantined_overtime_claims} note={`${data.payrollRiskSummary.pending_imputation_shifts} shifts awaiting imputation`} />
    </div>
    <div className="section-grid">
      <section className="panel-white span-7"><div className="panel-heading"><h2 className="panel-title">Anomalies by severity</h2><span className="panel-caption">System integrity report</span></div><div className="panel-body"><AnomalyChart severity={data.aiTrustSummary.severity_breakdown} /></div></section>
      <section className="panel span-5"><div className="panel-heading"><h2 className="panel-title">Current risk posture</h2><span className="panel-caption">Payroll reconciliation</span></div><div className="panel-body">
        <div className="metric-label">Reconciliation risk</div><div style={{ font: "400 26px var(--font-heading)", margin: "5px 0 15px" }}>{data.payrollRiskSummary.reconciliation_risk_level}</div>
        <div className="small muted">Active quarantine alerts</div>{data.activeQuarantineAlerts.length ? <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{data.activeQuarantineAlerts.map((alert, i) => <li key={`${alert}-${i}`} style={{ marginBottom: 5 }}>{alert}</li>)}</ul> : <p className="small muted">No active quarantine alerts reported.</p>}
        <hr className="divider" /><div className="small muted">Shadow biometric pins</div><div className="mono" style={{ marginTop: 5, overflowWrap: "anywhere" }}>{data.payrollRiskSummary.shadow_biometric_pins.join(", ") || "None reported"}</div>
      </div></section>
      <section className="panel-white span-5"><div className="panel-heading"><h2 className="panel-title">Learning model</h2><span className="panel-caption">{data.activeLearningModel.model_architecture}</span></div><div className="panel-body">
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}><span className="status-pill">{data.activeLearningModel.active_learning_trained ? "Trained" : "Cold start"}</span><span className="small muted">{data.activeLearningModel.supervisor_decisions_recorded} supervisor decisions recorded</span></div>
        {!data.activeLearningModel.active_learning_trained && <p className="notice" style={{ marginTop: 14 }}><strong>Cold-start state.</strong> activeLearningModel.active_learning_trained is false; model feedback has not reached its trained state.</p>}
      </div></section>
      <section className="panel-white span-7"><div className="panel-heading"><h2 className="panel-title">Latest device flags</h2><span className="panel-caption">{allFlags.length} flags across selected fleet</span></div><div className="panel-body">
        {dashboards.error ? <ErrorPanel error={dashboards.error} retry={() => { void dashboards.mutate(); }} /> : dashboards.isLoading ? <LoadingState rows={3} /> : <FlagTimeline flags={allFlags} locale={config.locale} timeZone={config.timeZone} />}
      </div></section>
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Hardware fleet</h2><span className="panel-caption">Device dashboards queried only for reported serials</span></div>
        {dashboards.isLoading ? <LoadingState rows={3} /> : dashboards.error ? <ErrorPanel error={dashboards.error} retry={() => { void dashboards.mutate(); }} /> : !dashboards.data?.length ? <EmptyState title="No registered device serials" detail="The integrity report did not provide hardwareFleet.device_list entries." /> :
        <div className="table-wrap"><table><thead><tr><th>Serial</th><th>Device</th><th>Location</th><th>Punches</th><th>Flags</th><th>Recent punches</th></tr></thead><tbody>{dashboards.data.map((device) => <tr key={device.sn}><td className="mono">{device.sn}</td><td>{device.device_name}</td><td>{device.device_location}</td><td>{device.total_punches.toLocaleString(config.locale)}</td><td>{device.total_flags}</td><td>{device.recent_punches.length}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
    <p className="small muted" style={{ marginTop: 19 }}>Report generated {formatDateTime(data.generatedAt, config.locale, config.timeZone)}.</p>
  </main>;
}

export function FraudReviewPage() {
  const config = useAppConfig();
  const queue = useErpResource<AuditQueueItem[]>(erpRoutes.auditQueue);
  const overtime = useErpResource<OvertimeRecord[]>(erpRoutes.overtime);
  const ghost = useErpResource<GhostReconciliation>(erpRoutes.ghostAnalysis);
  const decisions = useErpResource<AuditDecision[]>(erpRoutes.auditDecisions);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  async function decide(record: OvertimeRecord, decision: Decision, resolutionNote: string) {
    const targetId = `${record.empCode}:${record.shiftDate}`;
    setBusyId(targetId); setMessage(""); setFailure("");
    try {
      const input: AuditDecisionInput = { targetType: "OVERTIME", targetId, decision, resolutionNote };
      await apiPost<AuditDecision>(erpRoutes.auditDecisions, input);
      await Promise.all([overtime.mutate(), queue.mutate(), decisions.mutate()]);
      setMessage(`${decision === "APPROVED" ? "Approval" : "Rejection"} recorded for ${targetId}.`);
    } catch (error) { setFailure(displayApiError(error)); }
    finally { setBusyId(null); }
  }
  const anyLoading = queue.isLoading || overtime.isLoading || ghost.isLoading || decisions.isLoading;
  const anyError = queue.error || overtime.error || ghost.error || decisions.error;
  const retry = () => { void Promise.all([queue.mutate(), overtime.mutate(), ghost.mutate(), decisions.mutate()]); };
  return <main className="page-wrap">{page("Review queue", "Fraud review", "Inspect flagged overtime, sensor context and biometric reconciliation signals before recording a decision.")}
    {message && <div style={{ marginBottom: 14 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 14 }}><Feedback error>{failure}</Feedback></div>}
    {anyLoading ? <LoadingState rows={6} /> : anyError ? <ErrorPanel error={anyError} retry={retry} /> : <div className="section-grid">
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Human review queue</h2><span className="panel-caption">{queue.data?.length ?? 0} items · decisions remain append-only</span></div>{!queue.data?.length ? <EmptyState title="Queue is clear" detail="No audit queue items were returned by the ERP." /> : <div className="table-wrap"><table><thead><tr><th>Employee / shift</th><th>Anomaly</th><th>Urgency</th><th>Uncertainty</th><th>Feature summary</th><th>Feature vector</th></tr></thead><tbody>{queue.data.map((item) => <tr key={`${item.targetType}:${item.targetId}`}><td><strong>{item.empName}</strong><div className="mono muted">{item.empCode} · {item.shiftDate}</div></td><td>{item.anomalyKind}</td><td><span className="status-pill">{item.urgency}</span></td><td className="mono">{item.uncertaintyScore}</td><td>{item.featureSummary}</td><td><details><summary className="small">Inspect</summary><pre className="mono" style={{ whiteSpace: "pre-wrap" }}>{item.featureVectorJson}</pre></details></td></tr>)}</tbody></table></div>}</section>
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Overtime decisions</h2><span className="panel-caption">Six operational statuses shown as human labels</span></div>{overtime.data?.length ? <OvertimeApprover records={overtime.data} onDecision={decide} busyId={busyId} locale={config.locale} /> : <EmptyState title="No overtime claims" detail="No overtime analysis records were returned." />}</section>
      <section className="panel span-6"><div className="panel-heading"><h2 className="panel-title">Ghost reconciliation</h2><span className="panel-caption">Risk {ghost.data?.riskLevel ?? "—"}</span></div><div className="panel-body">{ghost.data && <><Metric label="Terminal punches evaluated" value={ghost.data.totalTerminalPunchesEvaluated} /><hr className="divider" /><div className="small muted">Shadow biometric pins</div><p className="mono">{ghost.data.shadowBiometricPins.join(", ") || "None reported"}</p><div className="small muted">Ghost employee codes</div><p className="mono">{ghost.data.ghostEmployeeCodes.join(", ") || "None reported"}</p><div className="small muted">Non-biometric punches</div><p>{ghost.data.nonBiometricPunches.length} reported</p></>}</div></section>
      <section className="panel-white span-6"><div className="panel-heading"><h2 className="panel-title">Non-biometric signals</h2><span className="panel-caption">Source: ghost analysis</span></div>{ghost.data?.nonBiometricPunches.length ? <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Device time</th><th>Channel</th></tr></thead><tbody>{ghost.data.nonBiometricPunches.map((punch, index) => <tr key={`${punch.empCode}-${punch.devTime}-${index}`}><td>{punch.empName}<div className="mono muted">{punch.empCode}</div></td><td className="mono">{punch.devTime}</td><td>{punch.channel}</td></tr>)}</tbody></table></div> : <EmptyState title="No non-biometric punches" detail="The analysis returned no non-biometric punch records." />}</section>
    </div>}
  </main>;
}

export function AuditTrailPage() {
  const config = useAppConfig();
  const { data, error, isLoading, mutate } = useErpResource<AuditDecision[]>(erpRoutes.auditDecisions);
  const latest = useMemo(() => {
    const result = new Map<string, number>();
    (data ?? []).forEach((decision, index) => {
      const existingIndex = result.get(`${decision.targetType}:${decision.targetId}`);
      if (existingIndex === undefined || new Date(decision.decidedAt).getTime() >= new Date(data?.[existingIndex]?.decidedAt ?? 0).getTime()) result.set(`${decision.targetType}:${decision.targetId}`, index);
    });
    return result;
  }, [data]);
  return <main className="page-wrap">{page("Decision history", "Audit trail", "An append-only record of supervisor decisions. The latest entry governs each target; earlier entries remain visible.")}
    {isLoading ? <LoadingState rows={5} /> : error ? <ErrorPanel error={error} retry={() => { void mutate(); }} /> : !data?.length ? <div className="panel"><EmptyState title="No decisions recorded" detail="Approved and rejected decisions will appear here in the order returned by the ERP." /></div> :
      <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Full decision history</h2><span className="panel-caption">{data.length} append-only entries</span></div><div className="table-wrap"><table><thead><tr><th>Decision time</th><th>Target</th><th>Decision</th><th>Supervisor</th><th>Resolution note</th><th>State</th></tr></thead><tbody>{data.map((item, index) => <tr key={item.id}><td className="mono">{formatDateTime(item.decidedAt, config.locale, config.timeZone)}</td><td><span className="status-pill">{item.targetType}</span><div className="mono muted">{item.targetId}</div></td><td><strong>{item.decision}</strong></td><td>{item.supervisorId}</td><td>{item.resolutionNote || "—"}</td><td>{latest.get(`${item.targetType}:${item.targetId}`) === index ? <span className="status-pill">Latest governs</span> : <span className="small muted">Superseded; retained</span>}</td></tr>)}</tbody></table></div></section>}
  </main>;
}

export function MonthlyRosterPage() {
  const config = useAppConfig();
  const timesheets = useErpResource<Timesheet[]>(erpRoutes.timesheets);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  async function resolve(row: Timesheet, decision: Decision, approvedHours: number, resolutionNote: string) {
    const key = `${row.empCode}:${row.shiftDate}`; setBusyKey(key); setMessage(""); setFailure("");
    try {
      const input: TimesheetResolutionInput = { empCode: row.empCode, shiftDate: row.shiftDate, decision, approvedHours, resolutionNote };
      await apiPost(erpRoutes.resolveTimesheet, input);
      await timesheets.mutate();
      setMessage(`Timesheet resolution recorded for ${key}.`);
    } catch (error) { setFailure(displayApiError(error)); }
    finally { setBusyKey(null); }
  }
  return <main className="page-wrap">{page("Attendance", "Monthly roster", "Review attendance attribution, missing punches and supervisor approvals for ERP timesheets.")}
    <PayrollConfigurationNotice />
    {message && <div style={{ marginBottom: 14 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 14 }}><Feedback error>{failure}</Feedback></div>}
    {timesheets.isLoading ? <LoadingState rows={6} /> : timesheets.error ? <ErrorPanel error={timesheets.error} retry={() => { void timesheets.mutate(); }} /> : !timesheets.data?.length ? <div className="panel"><EmptyState title="No roster entries" detail="The ERP returned no timesheet records." /></div> :
      <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Timesheet review</h2><span className="panel-caption">{timesheets.data.length} entries · hours in ERP time</span></div><TimesheetGrid rows={timesheets.data} onResolve={resolve} busyKey={busyKey} locale={config.locale} /></section>}
  </main>;
}

export function SalaryProcessingPage() {
  const config = useAppConfig();
  const periods = useErpResource<PayrollPeriod[]>(erpRoutes.periods);
  const adjustments = useErpResource<PayrollAdjustment[]>(erpRoutes.adjustments);
  const overtime = useErpResource<OvertimeRecord[]>(erpRoutes.overtime);
  const [periodForm, setPeriodForm] = useState<PayrollPeriodInput>({ periodCode: "", startDate: "", endDate: "" });
  const [selectedCode, setSelectedCode] = useState("");
  const slips = useErpResource<Payslip[]>(selectedCode ? erpRoutes.payslips(selectedCode) : null);
  const [busy, setBusy] = useState("");
  const [busyOvertimeId, setBusyOvertimeId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  async function createPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("period"); setMessage(""); setFailure("");
    try { await apiPost<PayrollPeriod>(erpRoutes.periods, periodForm); await periods.mutate(); setPeriodForm({ periodCode: "", startDate: "", endDate: "" }); setMessage("Payroll period created."); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(""); }
  }
  async function closePeriod(id: number) {
    setBusy(`close-${id}`); setMessage(""); setFailure("");
    try { await apiPost(erpRoutes.closePeriod(id), {}); await periods.mutate(); setMessage("Payroll period closed."); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(""); }
  }
  async function reconcile() {
    setBusy("reconcile"); setMessage(""); setFailure("");
    try { await apiPost(erpRoutes.reconcile, {}); await Promise.all([adjustments.mutate(), periods.mutate()]); setMessage("Payroll adjustments reconciled."); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(""); }
  }
  async function decideOvertime(record: OvertimeRecord, decision: Decision, resolutionNote: string) {
    const targetId = `${record.empCode}:${record.shiftDate}`;
    setBusyOvertimeId(targetId); setMessage(""); setFailure("");
    try {
      const input: AuditDecisionInput = { targetType: "OVERTIME", targetId, decision, resolutionNote };
      await apiPost<AuditDecision>(erpRoutes.auditDecisions, input);
      await overtime.mutate();
      setMessage(`${decision === "APPROVED" ? "Approval" : "Rejection"} recorded for ${targetId}.`);
    } catch (error) { setFailure(displayApiError(error)); }
    finally { setBusyOvertimeId(null); }
  }
  return <main className="page-wrap">{page("Payroll ledger", "Salary processing", "Prepare periods, reconcile minute-level ledger deltas and inspect generated payslips.")}
    <PayrollConfigurationNotice />
    {message && <div style={{ marginBottom: 12 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 12 }}><Feedback error>{failure}</Feedback></div>}
    {(periods.isLoading || adjustments.isLoading) ? <LoadingState rows={5} /> : (periods.error || adjustments.error) ? <ErrorPanel error={periods.error || adjustments.error} retry={() => { void Promise.all([periods.mutate(), adjustments.mutate()]); }} /> :
    <div className="section-grid">
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Payroll periods</h2><Button onClick={reconcile} disabled={busy !== ""}>Reconcile adjustments</Button></div>
        {!periods.data?.length ? <EmptyState title="No payroll periods" detail="Create a period using the form below to begin payroll preparation." /> :
          <div className="table-wrap"><table><thead><tr><th>Period</th><th>Start</th><th>End</th><th>Status</th><th>Closed</th><th>Actions</th></tr></thead><tbody>{periods.data.map((period) => <tr key={period.id}><td className="mono">{period.periodCode}</td><td>{period.startDate}</td><td>{period.endDate}</td><td><span className="status-pill">{period.status}</span></td><td>{period.closedAt ? formatDateTime(period.closedAt, config.locale, config.timeZone) : "—"}</td><td className="table-action"><Button variant="secondary" disabled={period.status === "CLOSED" || busy !== ""} onClick={() => { void closePeriod(period.id); }}>Close period</Button><Button variant="quiet" onClick={() => setSelectedCode(period.periodCode)}>View payslips</Button></td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Overtime review</h2><span className="panel-caption">Decisions are recorded in the append-only audit trail</span></div>
        {overtime.isLoading ? <LoadingState rows={4} /> : overtime.error ? <ErrorPanel error={overtime.error} retry={() => { void overtime.mutate(); }} /> : overtime.data?.length
          ? <OvertimeApprover records={overtime.data} onDecision={decideOvertime} busyId={busyOvertimeId} locale={config.locale} />
          : <EmptyState title="No overtime claims" detail="No overtime analysis records were returned." />}
      </section>
      <section className="panel span-5"><div className="panel-heading"><h2 className="panel-title">Open a payroll period</h2></div><div className="panel-body"><form onSubmit={createPeriod}>
        <div className="form-field"><label className="field-label" htmlFor="period-code">Period code</label><input id="period-code" className="field" required value={periodForm.periodCode} onChange={(e) => setPeriodForm((p) => ({ ...p, periodCode: e.target.value }))} placeholder="YYYY-MM" /></div>
        <div className="field-row"><div className="form-field"><label className="field-label" htmlFor="period-start">Start date</label><input id="period-start" type="date" className="field" required value={periodForm.startDate} onChange={(e) => setPeriodForm((p) => ({ ...p, startDate: e.target.value }))} /></div><div className="form-field"><label className="field-label" htmlFor="period-end">End date</label><input id="period-end" type="date" className="field" required value={periodForm.endDate} onChange={(e) => setPeriodForm((p) => ({ ...p, endDate: e.target.value }))} /></div></div>
        <Button disabled={busy !== ""}>Create period</Button>
      </form></div></section>
      <section className="panel-white span-7"><div className="panel-heading"><h2 className="panel-title">Adjustment ledger</h2><span className="panel-caption">Deltas stored as integer minutes</span></div>{!adjustments.data?.length ? <EmptyState title="No ledger adjustments" detail="Reconciliation adjustments returned by the ERP will appear here." /> : <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Version</th><th>Regular delta</th><th>Overtime delta</th><th>Reason</th><th>Created</th></tr></thead><tbody>{adjustments.data.map((item) => <tr key={item.id}><td className="mono">{item.empCode}</td><td>{item.adjustmentVersion}</td><td>{formatHours(minutesToHours(item.regularDeltaMinutes), config.locale)} h</td><td>{formatHours(minutesToHours(item.otDeltaMinutes), config.locale)} h</td><td>{item.reason}</td><td className="small">{formatDateTime(item.createdAt, config.locale, config.timeZone)}</td></tr>)}</tbody></table></div>}</section>
      {selectedCode && <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Payslips · {selectedCode}</h2><Button variant="quiet" onClick={() => setSelectedCode("")}>Close view</Button></div>{slips.isLoading ? <LoadingState rows={4} /> : slips.error ? <ErrorPanel error={slips.error} retry={() => { void slips.mutate(); }} /> : !slips.data?.length ? <EmptyState title="No payslips generated" detail="No payslips were returned for this payroll period." /> : <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Regular</th><th>Approved OT</th><th>Suppressed OT</th><th>Pending OT</th><th>Gross</th><th>PF</th><th>ESIC</th><th>Professional tax</th><th>Net</th></tr></thead><tbody>{slips.data.map((slip) => <tr key={`${slip.periodCode}-${slip.empCode}`}><td>{slip.empName}<div className="mono muted">{slip.empCode}</div></td><td>{formatHours(slip.totalRegularHours, config.locale)} h</td><td>{formatHours(slip.totalApprovedOvertime, config.locale)} h</td><td>{formatHours(slip.suppressedFraudOvertime, config.locale)} h</td><td>{formatHours(slip.pendingAuditOvertime, config.locale)} h</td><td>{formatCurrency(slip.grossSalary, config.locale, config.currency)}</td><td>{formatCurrency(slip.pfDeduction, config.locale, config.currency)}</td><td>{formatCurrency(slip.esicDeduction, config.locale, config.currency)}</td><td>{formatCurrency(slip.professionalTax, config.locale, config.currency)}</td><td><strong>{formatCurrency(slip.netSalary, config.locale, config.currency)}</strong></td></tr>)}</tbody></table></div>}</section>}
    </div>}
  </main>;
}

export function EmployeeMasterPage() {
  const employees = useErpResource<Employee[]>(erpRoutes.employees);
  const [form, setForm] = useState<EmployeeInput>({ empCode: "", fullName: "", department: "" });
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [failure, setFailure] = useState("");
  async function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setFailure("");
    try { await apiPost<Employee>(erpRoutes.employees, form); await employees.mutate(); setForm({ empCode: "", fullName: "", department: "" }); setMessage("Employee added to the ERP master."); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(false); }
  }
  const employeeColumns: UserTableColumn<Employee>[] = [
    { key: "empCode", label: "Employee code", className: "mono" },
    { key: "fullName", label: "Full name" },
    { key: "department", label: "Department" },
  ];
  return <main className="page-wrap">{page("People", "Employee master", "Maintain the employee directory used to attribute attendance and payroll records.")}
    {message && <div style={{ marginBottom: 12 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 12 }}><Feedback error>{failure}</Feedback></div>}
    <div className="section-grid"><section className="panel span-4"><div className="panel-heading"><h2 className="panel-title">Add employee</h2></div><div className="panel-body"><form onSubmit={addEmployee}>
      {[["empCode", "Employee code"], ["fullName", "Full name"], ["department", "Department"]].map(([key, label]) => <div className="form-field" key={key}><label className="field-label" htmlFor={`emp-${key}`}>{label}</label><input id={`emp-${key}`} className="field" required value={form[key as keyof EmployeeInput]} onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))} /></div>)}
      <Button disabled={busy}>Add employee</Button></form></div></section>
      <section className="panel-white span-8"><div className="panel-heading"><h2 className="panel-title">Employee directory</h2><span className="panel-caption">{employees.data?.length ?? 0} listed</span></div>
        {employees.isLoading ? <LoadingState rows={5} /> : employees.error ? <ErrorPanel error={employees.error} retry={() => { void employees.mutate(); }} /> : !employees.data?.length ? <EmptyState title="Employee directory is empty" detail="Employees returned by the ERP will appear here." /> : <UserTable rows={employees.data} columns={employeeColumns} getRowKey={(employee) => employee.id} />}
      </section></div>
  </main>;
}

export function DeviceManagementPage() {
  const devices = useErpResource<Device[]>(erpRoutes.devices);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [failure, setFailure] = useState("");
  async function saveDevice(input: DeviceInput) {
    setBusy(true); setMessage(""); setFailure("");
    try { await apiPost<Device>(erpRoutes.devices, input); await devices.mutate(); setOpen(false); setEditing(null); setMessage(editing ? `Device ${input.sn} updated.` : `Device ${input.sn} registered.`); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(false); }
  }
  function add() { setEditing(null); setOpen(true); }
  function edit(device: Device) { setEditing(device); setOpen(true); }
  return <main className="page-wrap">{page("Hardware", "Device management", "Register attendance terminals and maintain their operational names and locations.", <Button onClick={add}>Register device</Button>)}
    {message && <div style={{ marginBottom: 12 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 12 }}><Feedback error>{failure}</Feedback></div>}
    {devices.isLoading ? <LoadingState rows={5} /> : devices.error ? <ErrorPanel error={devices.error} retry={() => { void devices.mutate(); }} /> : !devices.data?.length ? <div className="panel"><EmptyState title="No devices registered" detail="Register a terminal using its ERP serial number to begin managing device details." /></div> : <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Registered devices</h2><span className="panel-caption">{devices.data.length} devices</span></div><div className="table-wrap"><table><thead><tr><th>Serial number</th><th>Device name</th><th>Location</th><th>Configuration</th></tr></thead><tbody>{devices.data.map((device) => <tr key={device.id}><td className="mono">{device.sn}</td><td>{device.name}</td><td>{device.location}</td><td><Button variant="secondary" onClick={() => edit(device)}>Edit details</Button></td></tr>)}</tbody></table></div></section>}
    <DeviceConfigModal key={`${open ? "open" : "closed"}:${editing?.sn ?? "new"}`} open={open} onClose={() => { setOpen(false); setEditing(null); }} device={editing} onSave={saveDevice} busy={busy} />
  </main>;
}

export function AdminSettingsPage() {
  return <main className="page-wrap">{page("Administration", "Admin settings", "A read-only view of the fixed application accounts and their role-based access.")}
    <div className="notice" style={{ marginBottom: 18 }}>No user-management API exists. This page intentionally has no account editing, invitation or role mutation controls.</div><RoleManager />
  </main>;
}

export function NotPermittedPage() {
  return <main className="page-wrap">{page("Access control", "Not permitted", "Your signed-in role does not have access to this area.")}<div className="panel"><EmptyState title="Not permitted" detail="Ask an administrator to review the role access matrix." /></div></main>;
}
