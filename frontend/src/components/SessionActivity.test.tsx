import { fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { SessionActivity } from "@/components/SessionActivity";

afterEach(() => { vi.useRealTimers(); });

describe("SessionActivity", () => {
  it("touches the session at most once per interval", () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(0);
    render(
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 0, sessionTouchIntervalMs: 1000 }}>
        <SessionActivity />
      </Providers>,
    );
    fireEvent.keyDown(window);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.setSystemTime(1500);
    fireEvent.keyDown(window);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session/touch");
    vi.setSystemTime(1800);
    fireEvent.keyDown(window);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
