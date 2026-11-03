import type { ApprovalStatus, OvertimeStatus, TrustState } from "@/lib/types";

const statusLabels: Record<string, string> = {
  TRUSTED_AUTO_APPROVED: "Auto-approved",
  AUDIT_REQUIRED: "Audit required",
  SUSPICIOUS_CLOCK_TAMPERING_HELD: "Held: clock concern",
  UNUSUAL_DURATION_NEEDS_REVIEW: "Needs review",
  SUPERVISOR_RESOLVED: "Supervisor resolved",
  REJECTED: "Rejected",
  AUTO_APPROVED: "Auto-approved",
  IN_PROGRESS: "In progress",
  PENDING_SUPERVISOR_APPROVAL: "Pending supervisor",
};

export function humanizeStatus(status: OvertimeStatus | ApprovalStatus | string): string {
  return statusLabels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

export function formatCurrency(
  amount: number,
  locale: string,
  currency: string,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(
  value: string,
  locale: string,
  timeZone: string,
): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone,
  }).format(date);
}

export function formatDateTime(
  value: string,
  locale: string,
  timeZone: string,
): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

export function formatEpochSeconds(
  value: number,
  locale: string,
  timeZone: string,
): string {
  return formatDateTime(new Date(value * 1000).toISOString(), locale, timeZone);
}

export function minutesToHours(minutes: number): number {
  return minutes / 60;
}

export function formatHours(hours: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(hours);
}

export function parseDetail(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

export function trustLabel(value: TrustState): string {
  return value.replaceAll("_", " ");
}
