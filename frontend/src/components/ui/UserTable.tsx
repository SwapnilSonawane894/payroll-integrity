import type { ReactNode } from "react";

export interface UserTableColumn<T> {
  key: keyof T;
  label: string;
  className?: string;
  render?: (row: T) => ReactNode;
}

/** Short tables: on phones each row becomes a labelled card (see .table-stack in globals.css). */
export function UserTable<T extends object>({ rows, columns, getRowKey, stack = true }: {
  rows: T[];
  columns: UserTableColumn<T>[];
  getRowKey: (row: T) => string | number;
  stack?: boolean;
}) {
  return <div className="table-wrap"><table className={stack ? "table-stack" : undefined}><thead><tr>{columns.map((column) => <th key={String(column.key)}>{column.label}</th>)}</tr></thead><tbody>
    {rows.map((row) => <tr key={getRowKey(row)}>{columns.map((column) => <td key={String(column.key)} data-label={column.label} className={column.className}>{column.render ? column.render(row) : String(row[column.key] ?? "—")}</td>)}</tr>)}
  </tbody></table></div>;
}
