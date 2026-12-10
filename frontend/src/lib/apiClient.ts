import type { z } from "zod";
import type { ApiErrorBody } from "@/lib/types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string,
    public readonly details: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const erpRoutes = {
  me: "/api/me",
  devices: "/api/devices",
  employees: "/api/employees",
  absences: "/api/absences",
  absencesFor: (empCode: string) =>
    `/api/absences?empCode=${encodeURIComponent(empCode)}`,
  timesheets: "/api/timesheets",
  resolveTimesheet: "/api/timesheets/resolve",
  overtime: "/api/overtime/analysis",
  auditQueue: "/api/audit/queue",
  auditDecisions: "/api/audit/decisions",
  systemIntegrity: "/api/audit/system-integrity",
  reconcile: "/api/payroll/adjustments/reconcile",
  adjustments: "/api/payroll/adjustments",
  periods: "/api/payroll/periods",
  closePeriod: (id: number) => `/api/payroll/periods/${id}/close`,
  payslips: (periodCode: string) =>
    `/api/payroll/payslips/generate/${encodeURIComponent(periodCode)}`,
  ghostAnalysis: "/api/reconciliation/ghost-analysis",
  dashboard: (serial: string) =>
    `/api/dashboard/${encodeURIComponent(serial)}`,
  deviceUsers: (sn: string) => `/api/devices/${encodeURIComponent(sn)}/users`,
  deviceCommands: (sn: string) => `/api/devices/${encodeURIComponent(sn)}/commands`,
} as const;

function apiEndpoint(path: string): string {
  if (!path.startsWith("/api/")) {
    throw new Error("ERP requests must use an /api/ path.");
  }
  return `/api/erp${path}`;
}

async function responseValue<T>(response: Response): Promise<T> {
  const text = response.status === 204 ? "" : await response.text();
  let body: unknown;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
  }

  if (!response.ok) {
    const value =
      body && typeof body === "object"
        ? (body as Partial<ApiErrorBody>)
        : undefined;
    const status = response.status;
    const message =
      status === 403
        ? "Not permitted"
        : value?.message || `Request failed (${status}).`;
    if (status === 401 && typeof window !== "undefined") {
      window.location.replace("/login");
    }
    throw new ApiError(
      status,
      message,
      value?.code || (status === 401 ? "UNAUTHENTICATED" : "REQUEST_FAILED"),
      Array.isArray(value?.details) ? value.details : [],
    );
  }

  return body as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(apiEndpoint(path), {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  return responseValue<T>(response);
}

const MAX_CONTRACT_DETAILS = 5;

/** The ERP answered 2xx but the body does not match the expected shape. Lists the first few failing paths, never the values. */
export function contractMismatchError(
  path: string,
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): ApiError {
  const details = issues.slice(0, MAX_CONTRACT_DETAILS).map((issue) => {
    const where = issue.path.map((part) => String(part)).join(".") || "(root)";
    return `${path} ${where}: ${issue.message}`;
  });
  if (issues.length > MAX_CONTRACT_DETAILS) {
    details.push(`…and ${issues.length - MAX_CONTRACT_DETAILS} more`);
  }
  return new ApiError(502, "Unexpected response from the ERP", "CONTRACT_MISMATCH", details);
}

export async function apiGetParsed<S extends z.ZodTypeAny>(path: string, schema: S): Promise<z.output<S>> {
  const value = await apiGet<unknown>(path);
  const result = schema.safeParse(value);
  if (!result.success) throw contractMismatchError(path, result.error.issues);
  return result.data;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(apiEndpoint(path), {
    method: "POST",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return responseValue<T>(response);
}

export function displayApiError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "The request could not be completed.";
}
