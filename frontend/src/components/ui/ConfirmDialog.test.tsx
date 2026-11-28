import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

function Harness({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Open</button>
    <ConfirmDialog open={open} title="Close period?" message="Are you sure?" confirmLabel="Close period" onConfirm={onConfirm} onCancel={() => setOpen(false)} />
  </>;
}

function openDialog() {
  const onConfirm = vi.fn();
  render(<Harness onConfirm={onConfirm} />);
  const trigger = screen.getByRole("button", { name: "Open" });
  trigger.focus();
  fireEvent.click(trigger);
  return { onConfirm, trigger };
}

describe("ConfirmDialog", () => {
  it("is an alert dialog named by its title and described by its message", () => {
    openDialog();
    const dialog = screen.getByRole("alertdialog", { name: "Close period?" });
    expect(dialog).toHaveAccessibleDescription("Are you sure?");
  });

  it("starts with focus on Cancel, not on the destructive action", () => {
    openDialog();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("keeps Tab and Shift+Tab inside the dialog", () => {
    openDialog();
    screen.getByRole("button", { name: "Close period" }).focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Close dialog" })).toHaveFocus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: "Close period" })).toHaveFocus();
  });

  it("closes on Escape without confirming and returns focus to the trigger", () => {
    const { onConfirm, trigger } = openDialog();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it("confirms only when the confirm button is pressed", () => {
    const { onConfirm } = openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Close period" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disables the confirm button while busy", () => {
    render(<ConfirmDialog open title="t" message="m" confirmLabel="Go" busy onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
  });
});
