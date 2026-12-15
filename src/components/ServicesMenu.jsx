import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronDown, Search, LayoutGrid } from "lucide-react";
import { CATEGORIES, subscribeCategories } from "../data/categories";
import CategoryIcon from "./ui/CategoryIcon";
import { cx } from "./ui/cx";

export default function ServicesMenu({ onNavigate }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cats, setCats] = useState(() => [...CATEGORIES]);
  const rootRef = useRef(null);

  useEffect(() => subscribeCategories(() => setCats([...CATEGORIES])), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cats
      .filter((c) => c.active !== false)
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [cats, query]);

  const go = () => {
    setOpen(false);
    setQuery("");
    onNavigate && onNavigate();
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cx(
          "flex items-center gap-1.5 rounded-btn px-3 py-2 text-sm font-semibold transition-colors",
          open ? "bg-gw-navy text-gw-cream" : "text-gw-navy hover:bg-gw-sand/60"
        )}
      >
        <LayoutGrid size={16} />
        Services
        <ChevronDown size={14} className={cx("transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[560px] max-w-[92vw] overflow-hidden rounded-card border border-gw-border bg-gw-surface shadow-pop">
          <div className="border-b border-gw-border p-3">
            <div className="flex items-center gap-2 rounded-btn border border-gw-border bg-gw-bg px-3 py-2">
              <Search size={15} className="shrink-0 text-gw-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search services…"
                className="w-full bg-transparent text-sm text-gw-text placeholder:text-gw-muted focus:outline-none"
              />
            </div>
          </div>
          <div className="grid max-h-[26rem] grid-cols-2 gap-1 overflow-y-auto p-3 sm:grid-cols-3">
            {list.length === 0 && (
              <p className="col-span-full py-6 text-center text-sm text-gw-muted">No services match “{query}”.</p>
            )}
            {list.map((c) => (
              <Link
                key={c.id}
                to={`/discover?category=${c.id}`}
                onClick={go}
                className="group flex items-center gap-2.5 rounded-btn px-2.5 py-2 transition-colors hover:bg-gw-cream"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-gw-navy/5 text-gw-navy transition-colors group-hover:bg-gw-navy group-hover:text-gw-cream">
                  <CategoryIcon icon={c.icon} size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gw-navy">{c.name}</span>
                  <span className="block truncate text-[11px] text-gw-muted">{c.services?.[0] || ""}</span>
                </span>
              </Link>
            ))}
          </div>
          <Link
            to="/discover"
            onClick={go}
            className="block border-t border-gw-border bg-gw-cream/60 px-4 py-2.5 text-center text-sm font-bold text-gw-navy hover:bg-gw-sand/40"
          >
            Browse all workers →
          </Link>
        </div>
      )}
    </div>
  );
}
