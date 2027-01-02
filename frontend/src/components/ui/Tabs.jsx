import React from "react";
import { cx } from "./cx";

export default function Tabs({ items, active, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-gw-border">
      {items.map((item) => {
        const key = typeof item === "string" ? item : item.key;
        const label = typeof item === "string" ? item : item.label;
        return (
          <button
            key={key}
            onClick={() => onChange && onChange(key)}
            className={cx(
              "px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors",
              active === key
                ? "border-gw-primary text-gw-primary"
                : "border-transparent text-gw-muted hover:text-gw-text"
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
