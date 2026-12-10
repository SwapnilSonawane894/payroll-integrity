import { SalaryProcessingPage } from "@/features/salaryProcessing/SalaryProcessingPage";
import { requireUser } from "@/lib/auth";

export default async function Page() {
  await requireUser(["ADMIN"]);
  return <SalaryProcessingPage />;
}
