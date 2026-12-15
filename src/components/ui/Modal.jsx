import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "./cx";

export default function Modal({ open, onClose, title, children, footer, className }) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  // Portal to <body>: escapes stacking contexts (e.g. backdrop-blur on the
  // sticky header) that would trap position:fixed descendants.
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center sm:items-center">
        <div
          className={cx(
            "flex h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-none bg-gw-surface shadow-pop",
            "sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-card",
            className
          )}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gw-border px-5 py-4">
            <h3 className="text-lg font-semibold text-gw-text">{title}</h3>
            <button onClick={onClose} className="rounded-btn p-1 text-gw-muted hover:bg-slate-100" aria-label="Close">
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
          {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-gw-border px-5 py-4">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body
  );
}
