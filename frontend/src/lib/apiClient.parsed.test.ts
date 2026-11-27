import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError, apiGetParsed, contractMismatchError } from "@/lib/apiClient";

const schema = z.array(z.object({ id: z.number() }).passthrough());

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiGetParsed", () => {
  it("returns parsed data and keeps unknown fields", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([{ id: 1, extra: "x" }])));
    await expect(apiGetParsed("/api/x", schema)).resolves.toEqual([{ id: 1, extra: "x" }]);
  });

  it("raises CONTRACT_MISMATCH with the failing path when the shape is wrong", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([{ id: "1" }])));
    await expect(apiGetParsed("/api/x", schema)).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      code: "CONTRACT_MISMATCH",
      message: "Unexpected response from the ERP",
      details: [expect.stringContaining("/api/x 0.id")],
    });
  });

  it("lets ERP error responses through unchanged", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ code: "BOOM", message: "ERP failed", details: [] }, { status: 500 }),
    ));
    await expect(apiGetParsed("/api/x", schema)).rejects.toMatchObject({ status: 500, code: "BOOM", message: "ERP failed" });
  });
});

describe("contractMismatchError", () => {
  it("caps the details at five and reports how many more", () => {
    const issues = Array.from({ length: 7 }, (_, index) => ({ path: [index, "id"], message: "bad" }));
    const error = contractMismatchError("/api/x", issues);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.details).toHaveLength(6);
    expect(error.details[0]).toBe("/api/x 0.id: bad");
    expect(error.details[5]).toBe("…and 2 more");
  });

  it("names the root when the whole body is the wrong type", () => {
    expect(contractMismatchError("/api/x", [{ path: [], message: "expected array" }]).details).toEqual(["/api/x (root): expected array"]);
  });
});
