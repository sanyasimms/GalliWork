import React from "react";
import { Link } from "react-router";
import { ArrowRight, Search, MapPin, Star } from "lucide-react";
import { CATEGORIES } from "../../data/categories";
import { WORKERS } from "../../data/workers";
import CategoryIcon from "../../components/ui/CategoryIcon";
import WorkerCard from "../../components/WorkerCard";
import PageShell from "../../components/layout/PageShell";

export default function Landing() {
  const topWorkers = [...WORKERS].sort((a, b) => b.rating - a.rating).slice(0, 3);
  return (
    <div>
      <PageShell>
        {/* Hero */}
        <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-teal-700 via-teal-600 to-slate-900 p-8 text-white shadow-pop sm:p-14">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold sm:text-5xl">
              Your neighbourhood. Your workers. Your convenience.
            </h1>
            <p className="mt-4 text-base text-teal-100 sm:text-lg">
              GalliWork connects residents, students and working professionals with
              local service providers — ironing, plumbing, electricals, maids and more.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/discover"
                className="inline-flex items-center justify-center gap-2 rounded-btn bg-gw-accent px-6 py-3 font-semibold text-slate-900 hover:bg-amber-600"
              >
                <Search size={18} /> Find services
              </Link>
              <Link
                to="/worker"
                className="inline-flex items-center justify-center gap-2 rounded-btn border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10"
              >
                Become a worker <ArrowRight size={18} />
              </Link>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["14", "Service categories"],
              ["16+", "Local workers"],
              ["₹0", "Commission model"],
              ["4.8/5", "Average rating"],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-white/10 p-4 text-center">
                <div className="text-2xl font-bold">{v}</div>
                <div className="text-xs text-teal-100">{l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gw-text">Explore categories</h2>
            <Link to="/categories" className="text-sm font-medium text-gw-primary">
              View all
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.slice(0, 8).map((c) => (
              <Link
                key={c.id}
                to={`/discover?category=${c.id}`}
                className="rounded-card border border-gw-border bg-gw-surface p-4 shadow-card transition-shadow hover:shadow-pop"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-gw-primary">
                  <CategoryIcon icon={c.icon} size={20} />
                </span>
                <div className="mt-3 font-semibold text-gw-text">{c.name}</div>
                <div className="text-xs text-gw-muted">{c.services.length} services</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured workers */}
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gw-text">Top rated workers</h2>
            <Link to="/discover" className="text-sm font-medium text-gw-primary">
              Browse all
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topWorkers.map((w) => (
              <WorkerCard key={w.id} worker={w} />
            ))}
          </div>
        </section>
      </PageShell>
    </div>
  );
}
