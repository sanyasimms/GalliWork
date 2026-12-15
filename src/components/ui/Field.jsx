import React from "react";
import { cx } from "./cx";

export default function Field({ label, hint, required, children, className }) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label className="text-sm font-medium text-gw-text">
        {label}
        {required && <span className="text-gw-danger"> *</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-gw-muted">{hint}</p>}
    </div>
  );
}
