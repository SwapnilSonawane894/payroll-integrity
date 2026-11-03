import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ApiError } from "@/lib/apiClient";
import { ErrorPanel } from "@/components/ui/PageStates";

describe("ErrorPanel", () => {
  it("shows ERP error messages and details", () => {
    render(
      <ErrorPanel
        error={new ApiError(400, "Invalid employee", "VALIDATION_FAILED", ["Employee code is required"])}
        retry={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid employee");
    expect(screen.getByText("Employee code is required")).toBeInTheDocument();
  });

  it("labels permission errors as not permitted", () => {
    render(
      <ErrorPanel error={new ApiError(403, "Not permitted", "FORBIDDEN", [])} retry={vi.fn()} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Not permitted");
  });
});
