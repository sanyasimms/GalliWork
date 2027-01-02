import React from "react";
import { cx } from "./cx";

export default function Chip({ active, onClick, children, className }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-gw-primary bg-gw-primary text-white"
          : "border-gw-border bg-gw-surface text-gw-muted hover:border-gw-primary hover:text-gw-primary"
      )}
    >
      {children}
    </button>
  );
}
