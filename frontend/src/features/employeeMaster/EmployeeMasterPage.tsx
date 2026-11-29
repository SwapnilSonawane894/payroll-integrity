"use client";

import { useState, type FormEvent } from "react";
import { apiPost, displayApiError, erpRoutes } from "@/lib/apiClient";
import { useErpResource } from "@/lib/use-erp-resource";
import type { Employee, EmployeeInput } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Feedback, LoadingState, ErrorPanel, EmptyState } from "@/components/ui/PageStates";
import { UserTable, type UserTableColumn } from "@/components/ui/UserTable";
import { page } from "@/features/shared/page";
import { employeeListSchema } from "@/lib/schemas";

export function EmployeeMasterPage() {
  const employees = useErpResource<Employee[]>(erpRoutes.employees, employeeListSchema);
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
