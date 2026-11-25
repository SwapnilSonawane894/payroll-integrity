import { NotPermittedPage } from "@/components/ConsolePages";
import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";

export default async function Page() {
  const user = await requireUser();
  return <AppShell username={user.username} roles={user.roles}><NotPermittedPage /></AppShell>;
}
