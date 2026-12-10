import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "@/components/ui/Toast";

function Buttons() {
  const toast = useToast();
  return <>
    <button type="button" onClick={() => toast.success("Saved")}>success</button>
    <button type="button" onClick={() => toast.error("Failed")}>failure</button>
  </>;
}

function renderToasts(durationMs?: number) {
  render(<ToastProvider durationMs={durationMs}><Buttons /></ToastProvider>);
}

afterEach(() => { vi.useRealTimers(); });

describe("Toast", () => {
  it("announces messages through a polite live region", () => {
    renderToasts();
    fireEvent.click(screen.getByRole("button", { name: "success" }));
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("Saved");
  });

  it("shows errors as role alert", () => {
    renderToasts();
    fireEvent.click(screen.getByRole("button", { name: "failure" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  });

  it("removes a toast when it is dismissed", () => {
    renderToasts();
    fireEvent.click(screen.getByRole("button", { name: "success" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("auto-dismisses success toasts after the configured time but keeps errors", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    renderToasts(1000);
    fireEvent.click(screen.getByRole("button", { name: "success" }));
    fireEvent.click(screen.getByRole("button", { name: "failure" }));
    act(() => { vi.advanceTimersByTime(999); });
    expect(screen.getByText("Saved")).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });

  it("keeps success toasts until dismissed when no duration is configured", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    renderToasts();
    fireEvent.click(screen.getByRole("button", { name: "success" }));
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("throws a clear error outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Buttons />)).toThrow("Toast provider is missing.");
  });
});
