import type { AbsenceInput } from "@/lib/types";
import { isAbsenceType } from "@/features/absences/absenceTypes";

export interface AbsenceFormState {
  empCode: string;
  /** A type value, or "" until one is chosen. */
  type: string;
  startDate: string;
  endDate: string;
  note: string;
}

export type AbsenceFormField = "empCode" | "type" | "startDate" | "endDate";
export type AbsenceFormErrors = Partial<Record<AbsenceFormField, string>>;

export const EMPTY_ABSENCE_FORM: AbsenceFormState = { empCode: "", type: "", startDate: "", endDate: "", note: "" };

/** True for a real calendar date written YYYY-MM-DD. */
export function isIsoDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The note is sent only when it has text. The ERP decides the final rules; the server's answer is shown if it disagrees. */
export function validateAbsenceForm(form: AbsenceFormState): { errors: AbsenceFormErrors; payload: AbsenceInput | null } {
  const errors: AbsenceFormErrors = {};
  const empCode = form.empCode.trim();
  const note = form.note.trim();

  if (!empCode) errors.empCode = "Employee is required.";
  if (!form.type) errors.type = "Type is required.";
  else if (!isAbsenceType(form.type)) errors.type = "Choose a valid type.";

  if (!form.startDate) errors.startDate = "Start date is required.";
  else if (!isIsoDate(form.startDate)) errors.startDate = "Enter a valid start date.";
  if (!form.endDate) errors.endDate = "End date is required.";
  else if (!isIsoDate(form.endDate)) errors.endDate = "Enter a valid end date.";
  else if (!errors.startDate && form.endDate < form.startDate) errors.endDate = "End date must be on or after the start date.";

  if (Object.keys(errors).length > 0 || !isAbsenceType(form.type)) return { errors, payload: null };
  return {
    errors,
    payload: { empCode, type: form.type, startDate: form.startDate, endDate: form.endDate, ...(note ? { note } : {}) },
  };
}
