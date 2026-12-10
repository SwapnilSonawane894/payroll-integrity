"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Absence, Employee } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorPanel, LoadingState } from "@/components/ui/PageStates";
import { useToast } from "@/components/ui/Toast";
import { UserTable, type UserTableColumn } from "@/components/ui/UserTable";
import { page } from "@/features/shared/page";
import { pluralize } from "@/features/shared/format";
import { absenceListSchema, employeeListSchema } from "@/lib/schemas";
import { ABSENCE_TYPES, absenceTypeLabel, formatIsoDate } from "@/features/absences/absenceTypes";
import {
  EMPTY_ABSENCE_FORM, validateAbsenceForm,
  type AbsenceFormErrors, type AbsenceFormState,
} from "@/features/absences/absenceForm";

const PAID_NOTICE = "Which absence types are paid is configured on the server and is pending company policy and accountant review.";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return <div className="form-field">
    <label className="field-label" htmlFor={id}>{label}</label>
    {children}
    {error && <div className="small" role="alert" style={{ marginTop: 4 }}>{error}</div>}
  </div>;
}

/** All text below is rendered through React, which escapes it; nothing is inserted as HTML. */
export function AbsencesPage() {
  const config = useAppConfig();
  const toast = useToast();
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState<AbsenceFormState>(EMPTY_ABSENCE_FORM);
  const [errors, setErrors] = useState<AbsenceFormErrors>({});
  const [busy, setBusy] = useState(false);
  const employees = useErpResource<Employee[]>(erpRoutes.employees, employeeListSchema);
  const absences = useErpResource<Absence[]>(filter ? erpRoutes.absencesFor(filter) : erpRoutes.absences, absenceListSchema);
  const names = useMemo(() => new Map((employees.data ?? []).map((employee) => [employee.empCode, employee.fullName])), [employees.data]);
  const update = <K extends keyof AbsenceFormState>(key: K, value: AbsenceFormState[K]) => setForm((previous) => ({ ...previous, [key]: value }));

  async function addAbsence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateAbsenceForm(form);
    setErrors(result.errors);
    if (!result.payload) return;
    setBusy(true);
    try {
      await apiPost<Absence>(erpRoutes.absences, result.payload);
      await absences.mutate();
      setForm(EMPTY_ABSENCE_FORM);
      toast.success(`Absence recorded for ${result.payload.empCode}.`);
    } catch (error) { toast.error(displayApiError(error)); } finally { setBusy(false); }
  }

  const columns: UserTableColumn<Absence>[] = [
    { key: "empCode", label: "Employee", render: (row) => <><span>{names.get(row.empCode) ?? row.empCode}</span><div className="mono muted">{row.empCode}</div></> },
    { key: "type", label: "Type", render: (row) => <span className="status-pill">{absenceTypeLabel(row.type)}</span> },
    { key: "startDate", label: "Start", render: (row) => formatIsoDate(row.startDate, config.locale) },
    { key: "endDate", label: "End", render: (row) => formatIsoDate(row.endDate, config.locale) },
    { key: "note", label: "Note", render: (row) => <span style={{ overflowWrap: "anywhere" }}>{row.note ? row.note : "—"}</span> },
  ];

  return <main className="page-wrap">{page("People", "Absences", "Record leave and closures for employees and review the absence register.")}
    <div className="notice" style={{ marginBottom: 18 }}>{PAID_NOTICE}</div>
    <div className="section-grid">
      <section className="panel span-4"><div className="panel-heading"><h2 className="panel-title">Record an absence</h2></div><div className="panel-body">
        {employees.isLoading ? <LoadingState rows={3} />
          : employees.error ? <ErrorPanel error={employees.error} retry={() => { void employees.mutate(); }} />
          : !employees.data?.length ? <EmptyState title="No employees" detail="Add employees in the employee master before recording absences." />
          : <form onSubmit={addAbsence} noValidate>
            <Field id="abs-empCode" label="Employee" error={errors.empCode}>
              <select id="abs-empCode" className="field" aria-invalid={Boolean(errors.empCode)} value={form.empCode} onChange={(e) => update("empCode", e.target.value)}>
                <option value="">Select employee</option>
                {employees.data.map((employee) => <option key={employee.id} value={employee.empCode}>{`${employee.fullName} (${employee.empCode})`}</option>)}
              </select>
            </Field>
            <Field id="abs-type" label="Type" error={errors.type}>
              <select id="abs-type" className="field" aria-invalid={Boolean(errors.type)} value={form.type} onChange={(e) => update("type", e.target.value)}>
                <option value="">Select type</option>
                {ABSENCE_TYPES.map((type) => <option key={type} value={type}>{absenceTypeLabel(type)}</option>)}
              </select>
            </Field>
            <Field id="abs-start" label="Start date" error={errors.startDate}><input id="abs-start" className="field" type="date" aria-invalid={Boolean(errors.startDate)} value={form.startDate} onChange={(e) => update("startDate", e.target.value)} /></Field>
            <Field id="abs-end" label="End date" error={errors.endDate}><input id="abs-end" className="field" type="date" aria-invalid={Boolean(errors.endDate)} value={form.endDate} onChange={(e) => update("endDate", e.target.value)} /></Field>
            <Field id="abs-note" label="Note"><textarea id="abs-note" className="field" rows={3} value={form.note} onChange={(e) => update("note", e.target.value)} /></Field>
            <Button disabled={busy}>Add absence</Button>
          </form>}
      </div></section>
      <section className="panel-white span-8"><div className="panel-heading"><h2 className="panel-title">Absence register</h2><span className="panel-caption">{absences.data ? pluralize(absences.data.length, "absence", "absences") : "—"}</span></div>
        <div className="panel-body">
          <label className="field-label" htmlFor="abs-filter">Filter by employee</label>
          <select id="abs-filter" className="field field-inline" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All employees</option>
            {(employees.data ?? []).map((employee) => <option key={employee.id} value={employee.empCode}>{`${employee.fullName} (${employee.empCode})`}</option>)}
          </select>
        </div>
        {absences.isLoading ? <LoadingState rows={4} />
          : absences.error ? <ErrorPanel error={absences.error} retry={() => { void absences.mutate(); }} />
          : !absences.data?.length ? <EmptyState title="No absences recorded" detail={filter ? "No absences are recorded for this employee." : "Absences you record will appear here."} />
          : <UserTable rows={absences.data} columns={columns} getRowKey={(row) => row.id} />}
      </section>
    </div>
  </main>;
}
