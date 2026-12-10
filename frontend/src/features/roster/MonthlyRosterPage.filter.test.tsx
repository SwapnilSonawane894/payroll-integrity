import { SWRConfig } from "swr";
import { http, HttpResponse } from "msw";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { server } from "@/test/server";

vi.mock("@/features/roster/downloadFile", () => ({ downloadTextFile: vi.fn() }));

import { downloadTextFile } from "@/features/roster/downloadFile";
import { MonthlyRosterPage } from "@/features/roster/MonthlyRosterPage";

const api = "http://localhost:3000/api/erp/api";
const base = {
  firstIn: "2026-10-24T09:00:00", lastOut: "2026-10-24T17:00:00", totalHours: 8, missingOutPunch: false,
  imputedHours: null, attribution: "NORMAL", approvalStatus: "AUTO_APPROVED", deviceSn: "TERM-01",
};
const october = { ...base, empCode: "E-OCT", empName: "Oct Person", shiftDate: "2026-10-24" };
const november = { ...base, empCode: "E-NOV", empName: "Nov Person", shiftDate: "2026-11-03" };

afterEach(() => { vi.useRealTimers(); });

async function renderRoster(rows: unknown[]) {
  // 2026-10-31 20:00 UTC is already 1 November in Asia/Kolkata, so the default month is 2026-11.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-31T20:00:00Z"));
  server.use(http.get(`${api}/timesheets`, () => HttpResponse.json(rows)));
  render(
    <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0 }}>
        <MonthlyRosterPage />
      </Providers>
    </SWRConfig>,
  );
  return screen.findByLabelText("Month");
}

describe("MonthlyRosterPage month filter", () => {
  it("defaults to the current month in the configured time zone", async () => {
    const select = await renderRoster([october, november]);
    expect(select).toHaveValue("2026-11");
    expect(screen.getByText("Nov Person")).toBeInTheDocument();
    expect(screen.queryByText("Oct Person")).not.toBeInTheDocument();
    expect(screen.getByText("1 of 2 entries")).toBeInTheDocument();
  });

  it("filters by the chosen month and can show all months", async () => {
    const select = await renderRoster([october, november]);
    fireEvent.change(select, { target: { value: "2026-10" } });
    expect(screen.getByText("Oct Person")).toBeInTheDocument();
    expect(screen.queryByText("Nov Person")).not.toBeInTheDocument();
    fireEvent.change(select, { target: { value: "" } });
    expect(screen.getByText("Oct Person")).toBeInTheDocument();
    expect(screen.getByText("Nov Person")).toBeInTheDocument();
  });

  it("explains an empty month and disables the export", async () => {
    await renderRoster([october]);
    expect(screen.getByText("No roster entries for this month")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
  });
});

describe("MonthlyRosterPage CSV export", () => {
  it("exports only the filtered rows", async () => {
    await renderRoster([october, november]);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(downloadTextFile).toHaveBeenCalledTimes(1);
    const [filename, content, mime] = vi.mocked(downloadTextFile).mock.calls[0];
    expect(filename).toBe("roster-2026-11.csv");
    expect(mime).toBe("text/csv");
    expect(content).toContain("Nov Person");
    expect(content).not.toContain("Oct Person");
    expect(await screen.findByText("Exported 1 entry to roster-2026-11.csv.")).toBeInTheDocument();
  });

  it("shows an error toast when the download fails", async () => {
    vi.mocked(downloadTextFile).mockImplementationOnce(() => { throw new Error("Blob unavailable"); });
    await renderRoster([november]);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Blob unavailable");
  });
});
