import React from "react";
import { cx } from "./cx";

export default function Card({ className, children, ...rest }) {
  return (
    <div
      className={cx("rounded-card bg-gw-surface shadow-card border border-gw-border/70 p-5", className)}
      {...rest}
    >
      {children}
    </div>
  );
}
