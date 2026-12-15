import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cx } from "./cx";

export default function Modal({ open, onClose, title, children, footer, className }) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className={cx("w-full max-w-lg rounded-card bg-gw-surface shadow-pop", className)}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-gw-border px-5 py-4">
          <h3 className="text-lg font-semibold text-gw-text">{title}</h3>
          <button onClick={onClose} className="rounded-btn p-1 text-gw-muted hover:bg-slate-100" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-gw-border px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
