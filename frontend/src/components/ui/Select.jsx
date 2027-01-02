import React from "react";
import { cx } from "./cx";

export default function Select({ className, children, ...rest }) {
  return (
    <select
      className={cx(
        "w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm text-gw-text focus:outline-none focus:border-gw-primary focus:ring-2 focus:ring-gw-primary/30",
        className
      )}
      {...rest}
    >
      {children}
    </select>
  );
}
