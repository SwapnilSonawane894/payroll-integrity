import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";

vi.mock("@/app/login/actions", () => ({ loginAction: vi.fn() }));

import LoginPage from "@/app/login/page";
import { loginAction } from "@/app/login/actions";

describe("LoginPage", () => {
  it("shows an ERP starting state and retries with the entered credentials", async () => {
    vi.mocked(loginAction)
      .mockResolvedValueOnce({ erpStarting: true, error: "starting" })
      .mockResolvedValue({ error: "Sign-in failed." });

    render(
      <Providers config={{ locale: "en-IN", currency: "INR", timeZone: "Asia/Kolkata", pollIntervalMs: 30 }}>
        <LoginPage />
      </Providers>,
    );
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "jane" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(/ERP starting/)).toBeInTheDocument();
    await waitFor(() => expect(loginAction).toHaveBeenCalledTimes(2));
    const retryData = vi.mocked(loginAction).mock.calls[1][1] as FormData;
    expect(retryData.get("username")).toBe("jane");
    expect(retryData.get("password")).toBe("pw");
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in failed.");
  });
});
