import React from "react";
import { useNavigate } from "react-router";
import { useApp, ROLES } from "../../store/AppContext";
import { cx } from "../ui/cx";

const LABELS = { customer: "Customer", worker: "Worker", admin: "Admin" };

export default function RoleSwitcher({ className, onSwitch }) {
  const { role, setRole } = useApp();
  const navigate = useNavigate();

  const switchRole = (r) => {
    if (r === role) return;
    setRole(r);
    navigate(`/${r}`);
    onSwitch && onSwitch();
  };

  return (
    <div className={cx("inline-flex rounded-btn border border-gw-border bg-slate-50 p-0.5", className)} role="group" aria-label="Switch role">
      {ROLES.map((r) => (
        <button
          key={r}
          onClick={() => switchRole(r)}
          aria-pressed={role === r}
          className={cx(
            "rounded-[8px] px-3 py-1.5 text-xs font-semibold transition-colors",
            role === r ? "bg-gw-primary text-white shadow-sm" : "text-gw-muted hover:text-gw-text"
          )}
        >
          {LABELS[r]}
        </button>
      ))}
    </div>
  );
}
