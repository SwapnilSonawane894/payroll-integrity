import { SalaryProcessingPage } from "@/components/ConsolePages";
import { requireUser } from "@/lib/auth";

export default async function Page() {
  await requireUser(["ADMIN"]);
  return <SalaryProcessingPage />;
}
