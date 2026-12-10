import { describe, expect, it } from "vitest";
import { absenceListSchema, absenceSchema } from "@/lib/schemas";

const row = { id: 1, empCode: "E1", startDate: "2026-10-05", endDate: "2026-10-07", type: "MEDICAL", note: "Flu" };

describe("absence schema", () => {
  it("accepts a valid row and keeps unknown fields", () => {
    const result = absenceSchema.safeParse({ ...row, extraField: "kept" });
    expect(result.success && result.data).toMatchObject({ ...row, extraField: "kept" });
  });
  it("treats the note as optional and nullable", () => {
    const { note: _note, ...withoutNote } = row;
    expect(absenceSchema.safeParse(withoutNote).success).toBe(true);
    expect(absenceSchema.safeParse({ ...row, note: null }).success).toBe(true);
  });
  it("does not reject a type it does not know, so the page can still show it", () => {
    expect(absenceSchema.safeParse({ ...row, type: "STUDY_LEAVE" }).success).toBe(true);
  });
  it("rejects wrong types and missing required fields", () => {
    expect(absenceSchema.safeParse({ ...row, id: "1" }).success).toBe(false);
    expect(absenceSchema.safeParse({ ...row, endDate: 20261007 }).success).toBe(false);
    expect(absenceSchema.safeParse({ ...row, note: 5 }).success).toBe(false);
    expect(absenceSchema.safeParse({ id: 1, empCode: "E1" }).success).toBe(false);
  });
  it("validates every row of a list", () => {
    expect(absenceListSchema.safeParse([row, row]).success).toBe(true);
    expect(absenceListSchema.safeParse([row, { ...row, id: "x" }]).success).toBe(false);
    expect(absenceListSchema.safeParse([]).success).toBe(true);
  });
});
