"use client";

import { useMemo } from "react";
import useSWR from "swr";
import { useAppConfig } from "@/app/providers";
import { apiGetParsed, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { DeviceDashboard, SystemIntegrityReport } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { LoadingState, ErrorPanel, EmptyState, Metric } from "@/components/ui/PageStates";
import { AnomalyChart } from "@/app/(ai)/_components/AnomalyChart";
import { FlagTimeline } from "@/app/(ai)/_components/FlagTimeline";
import { page } from "@/features/shared/page";
import { deviceDashboardSchema, systemIntegrityReportSchema } from "@/lib/schemas";
import { pluralize } from "@/features/shared/format";

export function AiDashboardPage() {
  const config = useAppConfig();
  const report = useErpResource<SystemIntegrityReport>(erpRoutes.systemIntegrity, systemIntegrityReportSchema);
  const serials = report.data?.hardwareFleet.device_list ?? [];
  const dashboardKey = report.data ? `device-dashboards:${serials.join("|")}` : null;
  const dashboards = useSWR<DeviceDashboard[]>(dashboardKey, async () => Promise.all(serials.map((sn) => apiGetParsed(erpRoutes.dashboard(sn), deviceDashboardSchema))), {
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
      <Metric label="Registered devices" value={data.hardwareFleet.registered_devices} note={`${pluralize(data.hardwareFleet.device_list.length, "serial", "serials")} in active fleet`} />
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
      <section className="panel-white span-7"><div className="panel-heading"><h2 className="panel-title">Latest device flags</h2><span className="panel-caption">{pluralize(allFlags.length, "flag", "flags")} across selected fleet</span></div><div className="panel-body">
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
