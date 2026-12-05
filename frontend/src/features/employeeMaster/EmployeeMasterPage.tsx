"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useAppConfig } from "@/app/providers";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Employee, SalaryMode } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Feedback, LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { UserTable, type UserTableColumn } from "@/components/ui/UserTable";
import { page } from "@/features/shared/page";
import { formatMoneyLoose } from "@/features/shared/format";
import {
  EMPLOYEE_LIMITS, EMPTY_EMPLOYEE_FORM, monthlyGross, toEmployeeRow, validateEmployeeForm,
  type EmployeeFormErrors, type EmployeeFormState, type EmployeeRow,
} from "@/features/employeeMaster/employeeForm";
import { employeeListSchema } from "@/lib/schemas";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return <div className="form-field">
    <label className="field-label" htmlFor={id}>{label}</label>
    {children}
    {error && <div className="small" role="alert" style={{ marginTop: 4 }}>{error}</div>}
  </div>;
}

function modeLabel(mode: Employee["salaryMode"]): string {
  return mode === "MONTHLY" ? "Monthly" : mode === "HOURLY" ? "Hourly" : "—";
}

export function EmployeeMasterPage() {
  const config = useAppConfig();
  const employees = useErpResource<Employee[]>(erpRoutes.employees, employeeListSchema);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_EMPLOYEE_FORM);
  const [errors, setErrors] = useState<EmployeeFormErrors>({});
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [failure, setFailure] = useState("");
  const update = <K extends keyof EmployeeFormState>(key: K, value: EmployeeFormState[K]) => setForm((previous) => ({ ...previous, [key]: value }));
  async function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setFailure("");
    const result = validateEmployeeForm(form);
    setErrors(result.errors);
    if (!result.payload) return;
    setBusy(true);
    try { await apiPost<Employee>(erpRoutes.employees, result.payload); await employees.mutate(); setForm(EMPTY_EMPLOYEE_FORM); setMessage("Employee added to the ERP master."); }
    catch (error) { setFailure(displayApiError(error)); } finally { setBusy(false); }
  }
  const money = (value: number | null | undefined) => formatMoneyLoose(value, config.locale, config.currency);
  const employeeColumns: UserTableColumn<EmployeeRow>[] = [
    { key: "empCode", label: "Employee code", className: "mono" },
    { key: "fullName", label: "Full name" },
    { key: "department", label: "Department" },
    { key: "salaryMode", label: "Mode", render: (row) => modeLabel(row.salaryMode) },
    { key: "basicMonthly", label: "Basic", render: (row) => money(row.basicMonthly) },
    { key: "hraMonthly", label: "HRA", render: (row) => money(row.hraMonthly) },
    { key: "specialAllowanceMonthly", label: "Special", render: (row) => money(row.specialAllowanceMonthly) },
    { key: "gross", label: "Gross", render: (row) => money(row.gross) },
  ];
  const monthly = form.salaryMode === "MONTHLY";
  return <main className="page-wrap">{page("People", "Employee master", "Maintain the employee directory used to attribute attendance and payroll records.")}
    {message && <div style={{ marginBottom: 12 }}><Feedback>{message}</Feedback></div>}{failure && <div style={{ marginBottom: 12 }}><Feedback error>{failure}</Feedback></div>}
    <div className="section-grid"><section className="panel span-4"><div className="panel-heading"><h2 className="panel-title">Add employee</h2></div><div className="panel-body"><form onSubmit={addEmployee} noValidate>
      <Field id="emp-empCode" label="Employee code" error={errors.empCode}><input id="emp-empCode" className="field" maxLength={EMPLOYEE_LIMITS.empCode} aria-invalid={Boolean(errors.empCode)} value={form.empCode} onChange={(e) => update("empCode", e.target.value)} /></Field>
      <Field id="emp-fullName" label="Full name" error={errors.fullName}><input id="emp-fullName" className="field" maxLength={EMPLOYEE_LIMITS.fullName} aria-invalid={Boolean(errors.fullName)} value={form.fullName} onChange={(e) => update("fullName", e.target.value)} /></Field>
      <Field id="emp-department" label="Department" error={errors.department}><input id="emp-department" className="field" maxLength={EMPLOYEE_LIMITS.department} aria-invalid={Boolean(errors.department)} value={form.department} onChange={(e) => update("department", e.target.value)} /></Field>
      <Field id="emp-salaryMode" label="Pay mode">
        <select id="emp-salaryMode" className="field" value={form.salaryMode} onChange={(e) => update("salaryMode", e.target.value as SalaryMode)}>
          <option value="HOURLY">Hourly</option>
          <option value="MONTHLY">Monthly</option>
        </select>
      </Field>
      {monthly && <>
        <Field id="emp-basic" label="Basic (monthly)" error={errors.basic}><input id="emp-basic" className="field" type="number" min="0" step="0.01" aria-invalid={Boolean(errors.basic)} value={form.basic} onChange={(e) => update("basic", e.target.value)} /></Field>
        <Field id="emp-hra" label="HRA (monthly)" error={errors.hra}><input id="emp-hra" className="field" type="number" min="0" step="0.01" aria-invalid={Boolean(errors.hra)} value={form.hra} onChange={(e) => update("hra", e.target.value)} /></Field>
        <Field id="emp-special" label="Special allowance (monthly)" error={errors.special}><input id="emp-special" className="field" type="number" min="0" step="0.01" aria-invalid={Boolean(errors.special)} value={form.special} onChange={(e) => update("special", e.target.value)} /></Field>
        <div className="form-field">
          <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={form.pfApplicable} onChange={(e) => update("pfApplicable", e.target.checked)} />PF applicable</label>
          <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={form.esicApplicable} onChange={(e) => update("esicApplicable", e.target.checked)} />ESIC applicable</label>
        </div>
        <p className="small muted" role="status">Monthly gross: {formatCurrency(monthlyGross(form), config.locale, config.currency)}</p>
      </>}
      <Button disabled={busy}>Add employee</Button></form></div></section>
      <section className="panel-white span-8"><div className="panel-heading"><h2 className="panel-title">Employee directory</h2><span className="panel-caption">{employees.data?.length ?? 0} listed</span></div>
        {employees.isLoading ? <LoadingState rows={5} /> : employees.error ? <ErrorPanel error={employees.error} retry={() => { void employees.mutate(); }} /> : !employees.data?.length ? <EmptyState title="Employee directory is empty" detail="Employees returned by the ERP will appear here." /> : <UserTable rows={employees.data.map(toEmployeeRow)} columns={employeeColumns} getRowKey={(employee) => employee.id} />}
      </section></div>
  </main>;
}
