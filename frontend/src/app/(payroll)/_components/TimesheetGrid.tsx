"use client";

import { useState } from "react";
import type { Decision, Timesheet } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { canResolveTimesheet } from "@/features/roster/timesheetRules";
import { isUnregisteredName, UNREGISTERED_PIN_NOTE } from "@/features/roster/payrollNote";
import { formatErpDateTime } from "@/features/shared/format";
import { formatHours, humanizeStatus } from "@/lib/utils";

interface PendingReject { row: Timesheet; note: string }

export function TimesheetGrid({ rows, onResolve, busyKey, locale, timeZone }: { rows: Timesheet[]; onResolve: (row: Timesheet, decision: Decision, approvedHours: number, note: string) => void; busyKey?: string | null; locale: string; timeZone?: string }) {
  const [drafts, setDrafts] = useState<Record<string, { hours: string; note: string }>>({});
  const [pendingReject, setPendingReject] = useState<PendingReject | null>(null);
  if (!rows.length) return <div className="empty-state"><h3 className="empty-title">No roster entries</h3><p className="empty-copy">No timesheets were returned for the selected period.</p></div>;
  return <>
    <div className="table-wrap"><table><thead><tr><th>Employee / date</th><th>First in</th><th>Last out</th><th>Hours</th><th>Approval</th><th>Attribution</th><th>Resolution</th></tr></thead><tbody>{rows.map((row) => {
      const key = `${row.empCode}:${row.shiftDate}`;
      const draft = drafts[key] ?? { hours: String(row.imputedHours ?? row.totalHours), note: "" };
      const resolvable = canResolveTimesheet(row);
      return <tr key={key}><td><strong>{row.empName}</strong>{isUnregisteredName(row.empName) && <div style={{ marginTop: 4 }}><span className="status-pill">{UNREGISTERED_PIN_NOTE}</span></div>}<div className="mono muted">{row.empCode} · {row.shiftDate}</div></td><td className="mono">{row.firstIn ? formatErpDateTime(row.firstIn, locale, timeZone) : "—"}</td><td className="mono">{row.lastOut ? formatErpDateTime(row.lastOut, locale, timeZone) : "Missing"}</td><td>{formatHours(row.totalHours, locale)} h</td><td><span className="status-pill">{humanizeStatus(row.approvalStatus)}</span></td><td><span className="status-pill">{row.attribution ? humanizeStatus(row.attribution) : "—"}</span></td><td className="col-wide">{resolvable ? <div><div className="row"><input className="field" type="number" min="0" max="24" step="0.25" aria-label={`Approved hours for ${key}`} value={draft.hours} onChange={(event) => setDrafts((prev) => ({ ...prev, [key]: { ...draft, hours: event.target.value } }))} /><input className="field" aria-label={`Resolution note for ${key}`} placeholder="Resolution note" value={draft.note} onChange={(event) => setDrafts((prev) => ({ ...prev, [key]: { ...draft, note: event.target.value } }))} /></div><div className="table-action" style={{ marginTop: 6 }}><Button disabled={!draft.note.trim() || busyKey === key || !Number.isFinite(Number(draft.hours)) || Number(draft.hours) < 0 || Number(draft.hours) > 24} onClick={() => onResolve(row, "APPROVED", Number(draft.hours), draft.note.trim())}>Approve hours</Button><Button variant="secondary" disabled={!draft.note.trim() || busyKey === key} onClick={() => setPendingReject({ row, note: draft.note.trim() })}>Reject</Button></div></div> : <span className="small muted">{row.missingOutPunch ? "Resolution opens once the entry is pending supervisor approval." : "No action required"}</span>}</td></tr>;
    })}</tbody></table></div>
    <ConfirmDialog
      open={pendingReject !== null}
      title="Reject timesheet?"
      message={pendingReject ? `Reject the timesheet for ${pendingReject.row.empName} on ${pendingReject.row.shiftDate}? It will be recorded with 0 approved hours and your note.` : ""}
      confirmLabel="Reject timesheet"
      tone="danger"
      onCancel={() => setPendingReject(null)}
      onConfirm={() => {
        const pending = pendingReject;
        setPendingReject(null);
        if (pending) onResolve(pending.row, "REJECTED", 0, pending.note);
      }}
    />
  </>;
}
