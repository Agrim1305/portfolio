"use client";

import { useEffect, useRef } from "react";

/* A modal sheet built on the native <dialog>. showModal() supplies the focus
   trap, an inert page behind, and focus return on close, so none of that is
   hand-rolled. Escape and a backdrop click ask the caller to close, so a close
   can animate (or update history) the same way whichever route it takes.
   Callers size, place and colour it with `className`. */
export function Sheet({
  open,
  onClose,
  label,
  labelledBy,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label?: string;
  labelledBy?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Not its first button: Safari rings that even after a tap.
      dialog.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        // The browser only lets a page hold Escape back after a user
        // gesture; otherwise the dialog closes itself and onClose follows.
        if (!e.cancelable) return;
        e.preventDefault();
        onClose();
      }}
      // Also fires, a moment late, after the caller closes the sheet itself:
      // `open` is false by then, or the sheet is already up again.
      onClose={() => {
        if (open && !ref.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      // A wheel over the sheet is the sheet's, never the page's.
      data-own-scroll
      className={`sheet outline-none m-0 max-h-none max-w-none p-0 text-ink shadow-[0_60px_120px_rgb(0_0_0/0.6)] ${className}`}
    >
      {children}
    </dialog>
  );
}
