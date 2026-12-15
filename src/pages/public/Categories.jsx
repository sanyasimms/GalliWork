import React from "react";
import { Link } from "react-router";
import { CATEGORIES } from "../../data/categories";
import { Search } from "lucide-react";
import CategoryArt from "../../components/ui/CategoryArt";
import PageShell from "../../components/layout/PageShell";

export default function Categories() {
  return (
    <PageShell>
      <h1 className="text-2xl font-bold text-gw-text">All 14 service categories</h1>
      <p className="mt-1 text-sm text-gw-muted">
        Every category is data-driven and manageable from the admin dashboard.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => (
          <div key={c.id} className={`rounded-card border bg-gw-surface p-5 shadow-card ${c.active === false ? "border-gw-border opacity-60" : "border-gw-border"}`}>
            <div className="flex items-start justify-between">
              <CategoryArt category={c} size="lg" />
              {c.active === false && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">disabled</span>}
            </div>
            <h3 className="mt-3 text-base font-semibold text-gw-text">{c.name}</h3>
            <p className="mt-1 text-sm text-gw-muted">{(c.description || c.services.join(" · "))}</p>
            {c.active !== false && (
              <Link
                to={`/discover?category=${c.id}`}
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gw-primary"
              >
                Find workers <Search size={14} />
              </Link>
            )}
          </div>
        ))}
      </div>
    </PageShell>
  );
}
