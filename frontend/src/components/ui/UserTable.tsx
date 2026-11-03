import type { ReactNode } from "react";

export interface UserTableColumn<T> {
  key: keyof T;
  label: string;
  className?: string;
  render?: (row: T) => ReactNode;
}

export function UserTable<T extends object>({ rows, columns, getRowKey }: {
  rows: T[];
  columns: UserTableColumn<T>[];
  getRowKey: (row: T) => string | number;
}) {
  return <div className="table-wrap"><table><thead><tr>{columns.map((column) => <th key={String(column.key)}>{column.label}</th>)}</tr></thead><tbody>
    {rows.map((row) => <tr key={getRowKey(row)}>{columns.map((column) => <td key={String(column.key)} className={column.className}>{column.render ? column.render(row) : String(row[column.key] ?? "—")}</td>)}</tr>)}
  </tbody></table></div>;
}
