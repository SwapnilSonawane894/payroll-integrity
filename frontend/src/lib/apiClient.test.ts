import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiGet, apiPost, displayApiError } from "@/lib/apiClient";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ERP API client", () => {
  it("maps the ERP error envelope to an ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json(
        { code: "VALIDATION_FAILED", message: "Invalid employee", details: ["Employee code is required"] },
        { status: 400 },
      ),
    ));

    await expect(apiPost("/api/employees", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      code: "VALIDATION_FAILED",
      message: "Invalid employee",
      details: ["Employee code is required"],
    });
  });

  it("uses a clear permission message for 403 responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ code: "FORBIDDEN", message: "Role denied", details: ["ADMIN only"] }, { status: 403 }),
    ));

    await expect(apiGet("/api/devices")).rejects.toMatchObject({
      status: 403,
      message: "Not permitted",
      details: ["ADMIN only"],
    });
  });

  it("rejects paths outside the ERP API namespace", async () => {
    await expect(apiGet("/employees")).rejects.toThrow("ERP requests must use an /api/ path.");
  });

  it("returns useful text for unknown errors", () => {
    expect(displayApiError(new Error("Network unavailable"))).toBe("Network unavailable");
    expect(displayApiError("unknown")).toBe("The request could not be completed.");
    expect(new ApiError(502, "Unavailable", "ERP_UNAVAILABLE", []).status).toBe(502);
  });
});
