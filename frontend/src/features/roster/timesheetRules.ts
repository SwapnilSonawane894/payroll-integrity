import type { Timesheet } from "@/lib/types";

/** The backend answers 409 for anything but PENDING_SUPERVISOR_APPROVAL, so only offer it then. */
export function canResolveTimesheet(row: Pick<Timesheet, "approvalStatus">): boolean {
  return row.approvalStatus === "PENDING_SUPERVISOR_APPROVAL";
}
