"use client";

import { ApiError, displayApiError } from "@/lib/apiClient";
import { Button } from "@/components/ui/Button";
import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="page-title">{title}</h1>{description && <p className="page-description">{description}</p>}</div>{actions && <div className="toolbar">{actions}</div>}</div>;
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return <div className="panel loading-block" aria-label="Loading"><div className="loading-row" style={{ width: "31%" }} />{Array.from({ length: rows }, (_, i) => <div className="loading-row" key={i} style={{ width: `${100 - (i % 3) * 11}%` }} />)}</div>;
}

export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  const message = displayApiError(error);
  const details = error instanceof ApiError ? error.details : [];
  return <div className="error-box" role="alert"><strong>{message === "Not permitted" ? "Not permitted" : "Unable to load this data"}</strong><div style={{ marginTop: 4 }}>{message}</div>{details.length > 0 && <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 20 }}>{details.map((detail, index) => <li key={`${index}-${detail}`}>{detail}</li>)}</ul>}<div style={{ marginTop: 12 }}><Button variant="secondary" onClick={retry}>Try again</Button></div></div>;
}

export function EmptyState({ title = "No records to review", detail = "When ERP records are available, they will appear here." }: { title?: string; detail?: string }) {
  return <div className="empty-state"><div className="empty-mark" aria-hidden="true">—</div><h2 className="empty-title">{title}</h2><p className="empty-copy">{detail}</p></div>;
}

export function ResourceState<T>({ loading, error, data, mutate, empty, children }: { loading: boolean; error?: unknown; data?: T; mutate: () => void; empty: boolean; children: (data: T) => ReactNode }) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorPanel error={error} retry={() => { void mutate(); }} />;
  if (empty || data == null) return <div className="panel"><EmptyState /></div>;
  return <>{children(data)}</>;
}

export function Metric({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return <div className="metric"><div className="metric-label">{label}</div><div className="metric-value">{value}</div>{note && <div className="metric-note">{note}</div>}</div>;
}

export function Feedback({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={error ? "error-box" : "feedback"} role={error ? "alert" : "status"}>{children}</div>;
}
