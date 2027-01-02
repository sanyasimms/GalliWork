import React from "react";
import { cx } from "./cx";

export default function Textarea({ className, ...rest }) {
  return (
    <textarea
      className={cx(
        "w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm text-gw-text placeholder:text-gw-muted focus:outline-none focus:border-gw-primary focus:ring-2 focus:ring-gw-primary/30",
        className
      )}
      {...rest}
    />
  );
}
