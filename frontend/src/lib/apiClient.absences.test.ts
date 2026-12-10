import { describe, expect, it } from "vitest";
import { erpRoutes } from "@/lib/apiClient";

describe("absence routes", () => {
  it("lists all absences or one employee's, with the code encoded", () => {
    expect(erpRoutes.absences).toBe("/api/absences");
    expect(erpRoutes.absencesFor("E-01")).toBe("/api/absences?empCode=E-01");
    expect(erpRoutes.absencesFor("A&B 1")).toBe("/api/absences?empCode=A%26B%201");
  });
});
