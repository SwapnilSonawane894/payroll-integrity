"use client";

import { useState } from "react";
import type { Decision, OvertimeRecord } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { humanizeStatus, formatHours } from "@/lib/utils";
import { TrustStateBadge } from "@/app/(ai)/_components/TrustStateBadge";

export function OvertimeApprover({ records, onDecision, busyId, locale }: { records: OvertimeRecord[]; onDecision: (record: OvertimeRecord, decision: Decision, note: string) => void; busyId?: string | null; locale: string }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!records.length) return <div className="empty-state"><h3 className="empty-title">No overtime exceptions</h3><p className="empty-copy">The ERP returned no overtime records requiring review.</p></div>;
  return <div className="table-wrap"><table><thead><tr><th>Employee / date</th><th>Hours</th><th>Trust</th><th>Review status</th><th>Resolution note</th><th>Decision</th></tr></thead><tbody>{records.map((record) => {
    const id = `${record.empCode}:${record.shiftDate}`;
    const note = notes[id] ?? "";
    const decided = record.overtimeStatus === "SUPERVISOR_RESOLVED" || record.overtimeStatus === "REJECTED";
    return <tr key={id}><td><strong>{record.empName}</strong><div className="mono muted">{record.empCode} · {record.shiftDate}</div></td><td>{formatHours(record.overtimeHours, locale)} h</td><td><TrustStateBadge state={record.deviceTrustState} /></td><td><span className="status-pill">{humanizeStatus(record.overtimeStatus)}</span></td><td style={{ minWidth: 170 }}><input className="field" aria-label={`Resolution note for ${id}`} value={note} onChange={(event) => setNotes((previous) => ({ ...previous, [id]: event.target.value }))} placeholder="Required for audit" /></td><td><div className="table-action">{!decided && <><Button disabled={!note.trim() || busyId === id} onClick={() => onDecision(record, "APPROVED", note.trim())}>Approve</Button><Button variant="secondary" disabled={!note.trim() || busyId === id} onClick={() => onDecision(record, "REJECTED", note.trim())}>Reject</Button></>}{decided && <span className="small muted">Decision recorded</span>}</div></td></tr>;
  })}</tbody></table></div>;
}
