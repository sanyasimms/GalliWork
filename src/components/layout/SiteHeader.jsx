import React, { useState } from "react";
import { Link, NavLink } from "react-router";
import { Menu, X, Wrench } from "lucide-react";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/discover", label: "Discover" },
  { to: "/categories", label: "Categories" },
  { to: "/price-estimator", label: "Price Estimator" },
  { to: "/emergency", label: "Emergency" },
];

const ROLES = [
  { to: "/customer", label: "Customer" },
  { to: "/worker", label: "Worker" },
  { to: "/admin", label: "Admin" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-gw-border bg-gw-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-bold text-gw-primary">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gw-primary text-white">
            <Wrench size={18} />
          </span>
          GalliWork
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-btn px-3 py-1.5 text-sm font-medium transition-colors ${isActive ? "bg-teal-50 text-gw-primary" : "text-gw-muted hover:bg-slate-100"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {ROLES.map((r) => (
            <Link
              key={r.to}
              to={r.to}
              className="rounded-btn border border-gw-border px-3 py-1.5 text-sm font-medium text-gw-text hover:border-gw-primary hover:text-gw-primary"
            >
              {r.label}
            </Link>
          ))}
        </div>
        <button className="rounded-btn p-2 text-gw-muted hover:bg-slate-100 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <div className="border-t border-gw-border bg-gw-surface p-3 md:hidden">
          {[...NAV, ...ROLES].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className="block rounded-btn px-3 py-2 text-sm font-medium text-gw-text hover:bg-slate-50"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
