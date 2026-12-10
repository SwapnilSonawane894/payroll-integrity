import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoleManager } from "@/app/(admin)/_components/RoleManager";
import { navigationForRoles } from "@/lib/navigation";

/** Rows of the access matrix: the account table also has three cells, but its second cell is a role name, not "Allowed". */
function matrix(): Map<string, string[]> {
  render(<RoleManager />);
  const rows = new Map<string, string[]>();
  for (const row of screen.getAllByRole("row")) {
    const cells = within(row).queryAllByRole("cell").map((cell) => cell.textContent ?? "");
    if (cells.length === 3 && cells[1] === "Allowed") rows.set(cells[0], cells);
  }
  return rows;
}

describe("RoleManager access matrix", () => {
  it("allows ADMIN and does not permit SUPERVISOR on Absences", () => {
    expect(matrix().get("Absences")).toEqual(["Absences", "Allowed", "Not permitted"]);
  });

  it("has one row per navigation page, matching the navigation roles", () => {
    const rows = matrix();
    const adminItems = navigationForRoles(["ADMIN"]);
    expect(rows.size).toBe(adminItems.length);
    for (const item of adminItems) {
      const expected = item.roles.includes("SUPERVISOR") ? "Allowed" : "Not permitted";
      expect(rows.get(item.label)?.[2]).toBe(expected);
    }
  });
});
