import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminSettingsPage } from "@/features/adminSettings/AdminSettingsPage";

describe("AdminSettingsPage", () => {
  it("shows the no user-management notice once", () => {
    render(<AdminSettingsPage />);
    expect(screen.getAllByText(/No user-management API/)).toHaveLength(1);
  });

  it("still lists the fixed accounts and the access matrix", () => {
    render(<AdminSettingsPage />);
    expect(screen.getByText("Fixed application accounts")).toBeInTheDocument();
    expect(screen.getByText("Access matrix")).toBeInTheDocument();
  });
});
