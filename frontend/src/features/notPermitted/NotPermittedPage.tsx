"use client";

import { EmptyState } from "@/components/ui/PageStates";
import { page } from "@/features/shared/page";

export function NotPermittedPage() {
  return <main className="page-wrap">{page("Access control", "Not permitted", "Your signed-in role does not have access to this area.")}<div className="panel"><EmptyState title="Not permitted" detail="Ask an administrator to review the role access matrix." /></div></main>;
}
