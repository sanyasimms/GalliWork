import React from "react";
import { cx } from "./cx";

export default function StatCard({ label, value, icon, tone }) {
  return (
    <div className={cx("rounded-card border border-gw-border bg-gw-surface p-4 shadow-card")}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-gw-muted">{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold text-gw-text">{value}</div>
    </div>
  );
}
