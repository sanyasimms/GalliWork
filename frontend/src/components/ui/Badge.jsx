import React from "react";
import { cx } from "./cx";

const TONES = {
  green: "bg-emerald-100 text-emerald-800",
  red: "bg-red-100 text-red-700",
  amber: "bg-amber-100 text-amber-800",
  blue: "bg-blue-100 text-blue-700",
  gray: "bg-slate-100 text-slate-600",
  teal: "bg-gw-peach text-gw-primary-dark",
  sage: "bg-gw-mint text-gw-sage",
  primary: "bg-gw-peach text-gw-primary-dark",
};

export default function Badge({ tone = "gray", children, className }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone] || TONES.gray, className)}>
      {children}
    </span>
  );
}
