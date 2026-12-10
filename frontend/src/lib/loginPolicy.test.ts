import { describe, expect, it } from "vitest";
import { clientIp, isErpUnavailableStatus, sanitizeRoles } from "@/lib/loginPolicy";

describe("sanitizeRoles", () => {
  it("drops unknown authorities such as FACTOR_PASSWORD and keeps known roles once", () => {
    expect(sanitizeRoles(["FACTOR_PASSWORD", "ADMIN", "ADMIN", "SUPERVISOR"])).toEqual(["ADMIN", "SUPERVISOR"]);
  });
  it("returns an empty list when no known role remains or the value is not an array", () => {
    expect(sanitizeRoles(["FACTOR_PASSWORD"])).toEqual([]);
    expect(sanitizeRoles("ADMIN")).toEqual([]);
    expect(sanitizeRoles(undefined)).toEqual([]);
  });
});

describe("login helpers", () => {
  it("treats 502, 503 and 504 as the ERP still starting", () => {
    expect([502, 503, 504].every(isErpUnavailableStatus)).toBe(true);
    expect([200, 401, 403, 500].some(isErpUnavailableStatus)).toBe(false);
  });
  it("uses the first forwarded address, then x-real-ip, then unknown", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
