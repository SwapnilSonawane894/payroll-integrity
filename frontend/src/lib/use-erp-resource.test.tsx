import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { Providers } from "@/app/providers";
import { ErrorPanel } from "@/components/ui/PageStates";
import { useErpResource } from "@/lib/use-erp-resource";
import { server } from "@/test/server";

const schema = z.array(z.object({ id: z.number() }).passthrough());

function Probe({ withSchema }: { withSchema: boolean }) {
  const { data, error } = useErpResource<{ id: number }[]>("/api/probe", withSchema ? schema : undefined);
  if (error) return <ErrorPanel error={error} retry={() => undefined} />;
  return <div>{data ? `rows:${data.length}` : "loading"}</div>;
}

function renderProbe(withSchema: boolean) {
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <Probe withSchema={withSchema} />
      </Providers>
    </SWRConfig>,
  );
}

const probeUrl = "http://localhost:3000/api/erp/api/probe";

describe("useErpResource with a schema", () => {
  it("shows the contract mismatch in the ErrorPanel", async () => {
    server.use(http.get(probeUrl, () => HttpResponse.json([{ id: "not-a-number" }])));
    renderProbe(true);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Unexpected response from the ERP");
    expect(alert).toHaveTextContent("/api/probe 0.id");
  });

  it("returns the data when the shape matches", async () => {
    server.use(http.get(probeUrl, () => HttpResponse.json([{ id: 1 }])));
    renderProbe(true);
    expect(await screen.findByText("rows:1")).toBeInTheDocument();
  });

  it("does not check the shape when no schema is given", async () => {
    server.use(http.get(probeUrl, () => HttpResponse.json([{ id: "not-a-number" }])));
    renderProbe(false);
    expect(await screen.findByText("rows:1")).toBeInTheDocument();
  });
});
