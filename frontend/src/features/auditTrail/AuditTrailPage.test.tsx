import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { AuditTrailPage } from "@/features/auditTrail/AuditTrailPage";
import { server } from "@/test/server";

const base = { targetType: "OVERTIME", targetId: "E1:2026-10-01", supervisorId: "sup", resolutionNote: null, featureVectorJson: null };

describe("AuditTrailPage", () => {
  it("marks the highest id as governing, not the latest timestamp", async () => {
    server.use(http.get("http://localhost:3000/api/erp/api/audit/decisions", () => HttpResponse.json([
      { ...base, id: 1, decision: "REJECTED", decidedAt: "2026-10-02T10:00:00Z" },
      { ...base, id: 2, decision: "APPROVED", decidedAt: "2026-10-01T10:00:00Z" },
    ])));
    render(
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
          <AuditTrailPage />
        </Providers>
      </SWRConfig>,
    );
    await screen.findByText("Full decision history");
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]).getByText(/Superseded/)).toBeInTheDocument();
    expect(within(rows[2]).getByText("Latest governs")).toBeInTheDocument();
  });
});
