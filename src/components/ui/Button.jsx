import React from "react";
import { cx } from "./cx";

const VARIANTS = {
  primary: "bg-gw-primary text-white hover:bg-gw-primary-dark",
  secondary: "bg-gw-primary-light text-gw-primary-dark",
  accent: "bg-gw-accent text-slate-900 hover:bg-amber-600",
  danger: "bg-gw-danger text-white hover:bg-red-700",
  ghost: "text-gw-text hover:bg-slate-100",
  outline: "border border-gw-border bg-gw-surface text-gw-text hover:border-gw-primary",
};

const SIZES = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export default function Button({
  variant = "primary", size = "md", className, children, ...rest
}) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-btn font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gw-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
