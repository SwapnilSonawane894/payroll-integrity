/** Absence kinds the ERP accepts. Whether a kind is paid is a server setting; the UI says nothing about it. */
export const ABSENCE_TYPES = ["VACATION", "MEDICAL", "PERSONAL", "OPERATIONAL_CLOSURE"] as const;
export type KnownAbsenceType = (typeof ABSENCE_TYPES)[number];

const LABELS: Record<KnownAbsenceType, string> = {
  VACATION: "Vacation",
  MEDICAL: "Medical",
  PERSONAL: "Personal",
  OPERATIONAL_CLOSURE: "Operational closure",
};

export function isAbsenceType(value: string): value is KnownAbsenceType {
  return (ABSENCE_TYPES as readonly string[]).includes(value);
}

/** Human label; an unknown type from the ERP is shown readably instead of hidden. */
export function absenceTypeLabel(type: string): string {
  if (isAbsenceType(type)) return LABELS[type];
  return type.trim() ? type.replaceAll("_", " ").toLowerCase() : "—";
}

const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Date-only ERP value (YYYY-MM-DD) in the configured locale. It is formatted as UTC so the calendar day never
 * shifts with the browser's or the site's time zone. Anything else is returned unchanged.
 */
export function formatIsoDate(value: string, locale: string): string {
  const match = ISO_DATE_PREFIX.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}
