import { type ReactNode } from "react";
import { PageHeader } from "@/components/ui/PageStates";

export function page(eyebrow: string, title: string, description: string, actions?: ReactNode) {
  return <PageHeader eyebrow={eyebrow} title={title} description={description} actions={actions} />;
}
