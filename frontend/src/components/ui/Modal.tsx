"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { nextTrapIndex } from "@/lib/focusTrap";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** "alertdialog" for confirmations that need an answer. */
  role?: "dialog" | "alertdialog";
  /** id of the element that describes the dialog (aria-describedby). */
  describedBy?: string;
  /** CSS selector inside the dialog that receives focus first. Default: the first control in the body. */
  initialFocus?: string;
}

export function Modal({ title, open, onClose, children, role = "dialog", describedBy, initialFocus }: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target =
      (initialFocus ? dialog.querySelector<HTMLElement>(initialFocus) : null) ??
      dialog.querySelector<HTMLElement>(".modal-body")?.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog;
    target.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onCloseRef.current(); return; }
      if (event.key !== "Tab") return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) { event.preventDefault(); dialog.focus(); return; }
      const index = nextTrapIndex(items.length, items.indexOf(document.activeElement as HTMLElement), event.shiftKey);
      if (index !== null) { event.preventDefault(); items[index].focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, initialFocus]);

  if (!open) return null;
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className="modal" role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy} tabIndex={-1}>
      <header className="modal-header"><h2 id={titleId} className="modal-title">{title}</h2><button className="button button-quiet" type="button" onClick={onClose} aria-label="Close dialog">Close</button></header>
      <div className="modal-body">{children}</div>
    </section>
  </div>;
}
