import { UserTable, type UserTableColumn } from "@/components/ui/UserTable";

const accounts = [
  { username: "admin", role: "ADMIN", access: "All console areas" },
  { username: "supervisor", role: "SUPERVISOR", access: "AI dashboard, fraud review, audit trail, monthly roster" },
];
const accountColumns: UserTableColumn<(typeof accounts)[number]>[] = [
  { key: "username", label: "Account", className: "mono" },
  { key: "role", label: "Role" },
  { key: "access", label: "Access" },
];

export function RoleManager() {
  return <div className="panel-white"><div className="panel-heading"><h2 className="panel-title">Fixed application accounts</h2><span className="panel-caption">Read only</span></div><UserTable rows={accounts} columns={accountColumns} getRowKey={(row) => row.username} /><div style={{ padding: "14px 16px" }} className="notice">No user-management API exists. Accounts, roles and access cannot be changed from this console.</div><div className="panel-heading"><h2 className="panel-title">Access matrix</h2></div><div className="table-wrap"><table><thead><tr><th>Workspace</th><th>ADMIN</th><th>SUPERVISOR</th></tr></thead><tbody>{[
    ["AI dashboard", "Allowed", "Allowed"], ["Fraud review", "Allowed", "Allowed"], ["Audit trail", "Allowed", "Allowed"], ["Monthly roster", "Allowed", "Allowed"], ["Salary processing", "Allowed", "Not permitted"], ["Employee master", "Allowed", "Not permitted"], ["Device management", "Allowed", "Not permitted"], ["Admin settings", "Allowed", "Not permitted"],
  ].map(([page, admin, supervisor]) => <tr key={page}><td>{page}</td><td>{admin}</td><td>{supervisor}</td></tr>)}</tbody></table></div></div>;
}
