"use client";

import { useState } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Decision, Timesheet, TimesheetResolutionInput } from "@/lib/types";
import { Feedback, LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { TimesheetGrid } from "@/app/(payroll)/_components/TimesheetGrid";
import { page } from "@/features/shared/page";
import { PayrollConfigurationNotice } from "@/features/shared/PayrollConfigurationNotice";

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
