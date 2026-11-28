"use client";

import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before an action that cannot be undone. Focus starts on Cancel; Escape and Cancel both dismiss without acting. */
export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = "Cancel", tone = "default", busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const messageId = useId();
  return <Modal open={open} title={title} onClose={onCancel} role="alertdialog" describedBy={messageId} initialFocus="[data-autofocus]">
    <p id={messageId} style={{ margin: 0 }}>{message}</p>
    <div className="modal-footer">
      <Button type="button" variant="secondary" data-autofocus onClick={onCancel}>{cancelLabel}</Button>
      <Button type="button" variant={tone === "danger" ? "danger" : "primary"} disabled={busy} onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  </Modal>;
}
