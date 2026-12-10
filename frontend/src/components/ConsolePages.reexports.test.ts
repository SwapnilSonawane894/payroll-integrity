import { describe, expect, it } from "vitest";
import * as barrel from "@/components/ConsolePages";
import { AiDashboardPage } from "@/features/aiDashboard/AiDashboardPage";
import { FraudReviewPage } from "@/features/fraudReview/FraudReviewPage";
import { MonthlyRosterPage } from "@/features/roster/MonthlyRosterPage";
import { SalaryProcessingPage } from "@/features/salaryProcessing/SalaryProcessingPage";
import { EmployeeMasterPage } from "@/features/employeeMaster/EmployeeMasterPage";
import { DeviceManagementPage } from "@/features/deviceManagement/DeviceManagementPage";
import { AdminSettingsPage } from "@/features/adminSettings/AdminSettingsPage";
import { NotPermittedPage } from "@/features/notPermitted/NotPermittedPage";

describe("ConsolePages re-exports", () => {
  it("re-exports every feature page unchanged", () => {
    expect(barrel.AiDashboardPage).toBe(AiDashboardPage);
    expect(barrel.FraudReviewPage).toBe(FraudReviewPage);
    expect(barrel.MonthlyRosterPage).toBe(MonthlyRosterPage);
    expect(barrel.SalaryProcessingPage).toBe(SalaryProcessingPage);
    expect(barrel.EmployeeMasterPage).toBe(EmployeeMasterPage);
    expect(barrel.DeviceManagementPage).toBe(DeviceManagementPage);
    expect(barrel.AdminSettingsPage).toBe(AdminSettingsPage);
    expect(barrel.NotPermittedPage).toBe(NotPermittedPage);
  });

  it("exposes exactly the eight page names", () => {
    expect(Object.keys(barrel).sort()).toEqual(["AdminSettingsPage", "AiDashboardPage", "DeviceManagementPage", "EmployeeMasterPage", "FraudReviewPage", "MonthlyRosterPage", "NotPermittedPage", "SalaryProcessingPage"]);
  });
});
