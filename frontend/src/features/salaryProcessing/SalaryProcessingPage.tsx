"use client";

import { useState, type FormEvent } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type {
  AuditDecision,
  AuditDecisionInput,
  Decision,
  OvertimeRecord,
  PayrollAdjustment,
  PayrollPeriod,
  PayrollPeriodInput,
  Payslip,
} from "@/lib/types";
import { formatCurrency, formatDateTime, formatHours, minutesToHours } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { useToast } from "@/components/ui/Toast";
import { OvertimeApprover } from "@/app/(payroll)/_components/OvertimeApprover";
import { page } from "@/features/shared/page";
import { PayrollConfigurationNotice } from "@/features/shared/PayrollConfigurationNotice";
import { overtimeRecordListSchema, payrollAdjustmentListSchema, payrollPeriodListSchema, payslipListSchema } from "@/lib/schemas";

export function SalaryProcessingPage() {
  const config = useAppConfig();
  const periods = useErpResource<PayrollPeriod[]>(erpRoutes.periods, payrollPeriodListSchema);
  const adjustments = useErpResource<PayrollAdjustment[]>(erpRoutes.adjustments, payrollAdjustmentListSchema);
  const overtime = useErpResource<OvertimeRecord[]>(erpRoutes.overtime, overtimeRecordListSchema);
  const [periodForm, setPeriodForm] = useState<PayrollPeriodInput>({ periodCode: "", startDate: "", endDate: "" });
  const [selectedCode, setSelectedCode] = useState("");
  const slips = useErpResource<Payslip[]>(selectedCode ? erpRoutes.payslips(selectedCode) : null, payslipListSchema);
  const [busy, setBusy] = useState("");
  const [closing, setClosing] = useState<PayrollPeriod | null>(null);
  const [busyOvertimeId, setBusyOvertimeId] = useState<string | null>(null);
  const toast = useToast();
  async function createPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("period");
    try { await apiPost<PayrollPeriod>(erpRoutes.periods, periodForm); await periods.mutate(); setPeriodForm({ periodCode: "", startDate: "", endDate: "" }); toast.success("Payroll period created."); }
    catch (error) { toast.error(displayApiError(error)); } finally { setBusy(""); }
  }
  async function closePeriod(id: number) {
    setBusy(`close-${id}`);
    try { await apiPost(erpRoutes.closePeriod(id), {}); await periods.mutate(); toast.success("Payroll period closed."); }
    catch (error) { toast.error(displayApiError(error)); } finally { setBusy(""); }
  }
  async function reconcile() {
    setBusy("reconcile");
    try { await apiPost(erpRoutes.reconcile, {}); await Promise.all([adjustments.mutate(), periods.mutate()]); toast.success("Payroll adjustments reconciled."); }
    catch (error) { toast.error(displayApiError(error)); } finally { setBusy(""); }
  }
  async function decideOvertime(record: OvertimeRecord, decision: Decision, resolutionNote: string) {
    const targetId = `${record.empCode}:${record.shiftDate}`;
    setBusyOvertimeId(targetId);
    try {
      const input: AuditDecisionInput = { targetType: "OVERTIME", targetId, decision, resolutionNote };
      await apiPost<AuditDecision>(erpRoutes.auditDecisions, input);
      await overtime.mutate();
      toast.success(`${decision === "APPROVED" ? "Approval" : "Rejection"} recorded for ${targetId}.`);
    } catch (error) { toast.error(displayApiError(error)); }
    finally { setBusyOvertimeId(null); }
  }
  return <main className="page-wrap">{page("Payroll ledger", "Salary processing", "Prepare periods, reconcile minute-level ledger deltas and inspect generated payslips.")}
    <PayrollConfigurationNotice />
    {(periods.isLoading || adjustments.isLoading) ? <LoadingState rows={5} /> : (periods.error || adjustments.error) ? <ErrorPanel error={periods.error || adjustments.error} retry={() => { void Promise.all([periods.mutate(), adjustments.mutate()]); }} /> :
    <div className="section-grid">
      <section className="panel-white span-12"><div className="panel-heading"><h2 className="panel-title">Payroll periods</h2><Button onClick={reconcile} disabled={busy !== ""}>Reconcile adjustments</Button></div>
        {!periods.data?.length ? <EmptyState title="No payroll periods" detail="Create a period using the form below to begin payroll preparation." /> :
          <div className="table-wrap"><table><thead><tr><th>Period</th><th>Start</th><th>End</th><th>Status</th><th>Closed</th><th>Actions</th></tr></thead><tbody>{periods.data.map((period) => <tr key={period.id}><td className="mono">{period.periodCode}</td><td>{period.startDate}</td><td>{period.endDate}</td><td><span className="status-pill">{period.status}</span></td><td>{period.closedAt ? formatDateTime(period.closedAt, config.locale, config.timeZone) : "—"}</td><td className="table-action"><Button variant="secondary" disabled={period.status === "CLOSED" || busy !== ""} onClick={() => setClosing(period)}>Close period</Button><Button variant="quiet" onClick={() => setSelectedCode(period.periodCode)}>View payslips</Button></td></tr>)}</tbody></table></div>}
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
    <ConfirmDialog
      open={closing !== null}
      title="Close payroll period?"
      message={closing ? `Close payroll period ${closing.periodCode}? This changes its status to CLOSED.` : ""}
      confirmLabel="Close period"
      tone="danger"
      busy={busy !== ""}
      onCancel={() => setClosing(null)}
      onConfirm={() => {
        const period = closing;
        setClosing(null);
        if (period) void closePeriod(period.id);
      }}
    />
  </main>;
}
