import { formatCurrency, formatDateTime } from "@/lib/utils";

/** "1 entry" / "2 entries". Pass both forms: English plurals are not always "+s". */
export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Backend decimals may arrive as numbers or as numeric text. */
export type Loose = number | string | null | undefined;

export function toFiniteNumber(value: Loose): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

/** Currency for a number or numeric text; "—" when empty; any other text is shown as sent. */
export function formatMoneyLoose(value: Loose, locale: string, currency: string): string {
  const amount = toFiniteNumber(value);
  if (amount !== null) return formatCurrency(amount, locale, currency);
  return typeof value === "string" && value.trim() ? value : "—";
}

export function formatNumberLoose(value: Loose, locale: string): string {
  const amount = toFiniteNumber(value);
  if (amount !== null) return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount);
  return typeof value === "string" && value.trim() ? value : "—";
}

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/;

/**
 * ERP times without a zone (LocalDateTime) are site wall-clock times, so they are shown as they are, in the configured
 * locale, with no conversion. Times that carry a zone are converted to the configured time zone.
 * Anything else is returned unchanged.
 */
export function formatErpDateTime(value: string, locale: string, timeZone?: string): string {
  const local = LOCAL_DATE_TIME.exec(value);
  if (local) {
    const [, year, month, day, hour, minute, second] = local;
    const wallClock = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second ?? 0)));
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(wallClock);
  }
  if (timeZone && /(?:Z|[+-]\d{2}:?\d{2})$/.test(value)) return formatDateTime(value, locale, timeZone);
  return value;
}
