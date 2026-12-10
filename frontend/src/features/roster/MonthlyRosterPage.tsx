"use client";

import { useState } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Decision, Timesheet, TimesheetResolutionInput } from "@/lib/types";
import { LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { TimesheetGrid } from "@/app/(payroll)/_components/TimesheetGrid";
import { page } from "@/features/shared/page";
import { PayrollConfigurationNotice } from "@/features/shared/PayrollConfigurationNotice";
import { currentMonth, filterByMonth, monthOptions } from "@/features/roster/rosterMonth";
import { rosterCsv, rosterFilename } from "@/features/roster/rosterCsv";
import { downloadTextFile } from "@/features/roster/downloadFile";
import { pluralize } from "@/features/shared/format";
import { timesheetListSchema } from "@/lib/schemas";

export function MonthlyRosterPage() {
  const config = useAppConfig();
  const timesheets = useErpResource<Timesheet[]>(erpRoutes.timesheets, timesheetListSchema);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [month, setMonth] = useState(() => currentMonth(config.timeZone));
  const toast = useToast();
  async function resolve(row: Timesheet, decision: Decision, approvedHours: number, resolutionNote: string) {
    const key = `${row.empCode}:${row.shiftDate}`; setBusyKey(key);
    try {
      const input: TimesheetResolutionInput = { empCode: row.empCode, shiftDate: row.shiftDate, decision, approvedHours, resolutionNote };
      await apiPost(erpRoutes.resolveTimesheet, input);
      await timesheets.mutate();
      toast.success(`Timesheet resolution recorded for ${key}.`);
    } catch (error) { toast.error(displayApiError(error)); }
    finally { setBusyKey(null); }
  }
  function exportCsv(rows: Timesheet[]) {
    const filename = rosterFilename(month);
    try {
      downloadTextFile(filename, rosterCsv(rows), "text/csv");
      toast.success(`Exported ${pluralize(rows.length, "entry", "entries")} to ${filename}.`);
    } catch (error) { toast.error(displayApiError(error)); }
  }
  const all = timesheets.data ?? [];
  const rows = filterByMonth(all, month);
  return <main className="page-wrap">{page("Attendance", "Monthly roster", "Review attendance attribution, missing punches and supervisor approvals for ERP timesheets.")}
    <PayrollConfigurationNotice />
    {timesheets.isLoading ? <LoadingState rows={6} /> : timesheets.error ? <ErrorPanel error={timesheets.error} retry={() => { void timesheets.mutate(); }} /> : !all.length ? <div className="panel"><EmptyState title="No roster entries" detail="The ERP returned no timesheet records." /></div> : <>
      <div className="toolbar" style={{ alignItems: "flex-end", marginBottom: 14 }}>
        <div>
          <label className="field-label" htmlFor="roster-month">Month</label>
          <select id="roster-month" className="field field-inline" value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="">All months</option>
            {monthOptions(all, month).map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <Button variant="secondary" disabled={!rows.length} onClick={() => exportCsv(rows)}>Export CSV</Button>
        <span className="small muted">{rows.length} of {pluralize(all.length, "entry", "entries")}</span>
      </div>
      {rows.length
        ? <section className="panel-white"><div className="panel-heading"><h2 className="panel-title">Timesheet review</h2><span className="panel-caption">{pluralize(rows.length, "entry", "entries")} · hours in ERP time</span></div><TimesheetGrid rows={rows} onResolve={resolve} busyKey={busyKey} locale={config.locale} timeZone={config.timeZone} /></section>
        : <div className="panel"><EmptyState title="No roster entries for this month" detail="Choose another month or All months." /></div>}
    </>}
  </main>;
}
