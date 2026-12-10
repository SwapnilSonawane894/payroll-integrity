/** Name given to punches whose PIN is not enrolled in the employee master. */
export const UNREGISTERED_NAME = "Unknown User";
export const UNREGISTERED_PIN_NOTE = "Unregistered PIN - not paid";

export function isUnregisteredName(name: string | null | undefined): boolean {
  return typeof name === "string" && name.trim().toLowerCase() === UNREGISTERED_NAME.toLowerCase();
}

/** Text for the CSV "Payroll note" column; empty for registered employees. */
export function payrollNoteFor(name: string | null | undefined): string {
  return isUnregisteredName(name) ? UNREGISTERED_PIN_NOTE : "";
}
