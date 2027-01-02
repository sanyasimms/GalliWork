import React from "react";
import { Link } from "react-router";
import { Search } from "lucide-react";
import { useApp } from "../../store/AppContext";
import CategoryArt from "../../components/ui/CategoryArt";
import PageShell from "../../components/layout/PageShell";

export default function Categories() {
  const { catalogCategories, catalogStatus, catalogError, refreshCatalog } = useApp();
  return (
    <PageShell>
      <h1 className="text-2xl font-bold text-gw-text">All service categories</h1>
      <p className="mt-1 text-sm text-gw-muted">
        Every category is managed from the admin dashboard.
      </p>
      {catalogStatus === "loading" && <p className="mt-6 text-sm text-gw-muted">Loading categories…</p>}
      {catalogStatus === "error" && (
        <div className="mt-6 rounded-card border border-gw-border bg-gw-surface p-5">
          <p className="text-sm text-gw-danger">{catalogError}</p>
          <button onClick={refreshCatalog} className="mt-2 text-sm font-bold text-gw-navy hover:underline">Retry</button>
        </div>
      )}
      {catalogStatus === "ready" && catalogCategories.length === 0 && (
        <p className="mt-6 text-sm text-gw-muted">No categories available yet.</p>
      )}
      {catalogStatus === "ready" && catalogCategories.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {catalogCategories.map((c) => (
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
      )}
    </PageShell>
  );
}
