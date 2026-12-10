import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("ConsolePages.tsx", () => {
  it("does not export AuditTrailPage; features/auditTrail is the only implementation", () => {
    const source = read("src/components/ConsolePages.tsx");
    expect(source).not.toMatch(/export\s+(?:async\s+)?function\s+AuditTrailPage\b/);
    expect(source).not.toMatch(/export\s+(?:const|let|var|class)\s+AuditTrailPage\b/);
    expect(source).not.toMatch(/export\s*\{[^}]*\bAuditTrailPage\b[^}]*\}/);
  });

  it("is not used by the audit-trail route, which imports the features version", () => {
    const page = read("src/app/(ai)/audit-trail/page.tsx");
    expect(page).toContain("@/features/auditTrail/AuditTrailPage");
    expect(page).not.toContain("ConsolePages");
  });
});
