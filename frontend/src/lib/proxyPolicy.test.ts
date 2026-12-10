import { describe, expect, it } from "vitest";
import { isAllowedErpMethod, isAllowedErpPath } from "@/lib/proxyPolicy";

describe("ERP proxy policy", () => {
  it.each(["GET", "POST"])("allows %s requests", (method) => {
    expect(isAllowedErpMethod(method)).toBe(true);
  });

  it.each(["PUT", "PATCH", "DELETE", "OPTIONS", "get"])("rejects %s requests", (method) => {
    expect(isAllowedErpMethod(method)).toBe(false);
  });

  it("allows only the configured API prefixes", () => {
    for (const path of [
      "/api/me",
      "/api/devices",
      "/api/absences",
      "/api/timesheets/resolve",
      "/api/dashboard/terminal-01",
      "/api/payroll/periods",
    ]) {
      expect(isAllowedErpPath(path)).toBe(true);
    }

    for (const path of [
      "/api/admin",
      "/api/absence",
      "/api/absences/../admin",
      "/api/devices/../admin",
      "/api/devices%2f..%2fadmin",
      "/outside/payroll",
      "/api",
    ]) {
      expect(isAllowedErpPath(path)).toBe(false);
    }
  });
});
