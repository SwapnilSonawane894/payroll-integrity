import { describe, expect, it } from "vitest";

const VALID_ROLES = new Set(["ADMIN", "SUPERVISOR"]);

function filterRoles(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is string => VALID_ROLES.has(value as string));
}

describe("login role filtering", () => {
  it("drops unknown roles and keeps ADMIN/SUPERVISOR", () => {
    expect(filterRoles(["ADMIN", "FACTOR_PASSWORD", "SUPERVISOR"])).toEqual(["ADMIN", "SUPERVISOR"]);
    expect(filterRoles(["SUPERVISOR"])).toEqual(["SUPERVISOR"]);
  });

  it("fails only if none of ADMIN/SUPERVISOR remain", () => {
    expect(filterRoles(["FACTOR_PASSWORD", "OTHER"])).toEqual([]);
    expect(filterRoles([])).toEqual([]);
    expect(filterRoles("not-an-array")).toEqual([]);
  });
});
