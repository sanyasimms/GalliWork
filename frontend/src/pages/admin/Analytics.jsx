import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { adminApi } from "../../lib/api";
import { CATEGORIES, getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import Badge from "../../components/ui/Badge";
import { ACTIVE_STATUSES, BOOKING_STATUS_LABEL } from "../../components/BookingBits";
import { Users, Briefcase, CalendarCheck, Star, RefreshCw, TrendingUp } from "lucide-react";

function Bar({ label, value, max, suffix = "" }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-gw-text">{label}</span>
        <span className="font-semibold text-gw-text">{value}{suffix}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-gw-primary" style={{ width: `${max ? (Number(value) / max) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

export default function AdminAnalytics() {
  const { workers, bookings, subscriptions, reviews, reports, getPlace, apiUser } = useApp();
  const isApiAdmin = apiUser?.role === "admin";
  const [apiStats, setApiStats] = useState(null);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (!isApiAdmin) return;
    adminApi.stats().then(setApiStats).catch((e) => setApiError(e.message));
  }, [isApiAdmin]);

  const stats = useMemo(() => {
    const completed = bookings.filter((b) => b.status === "completed");
    const customers = new Set([...bookings.map((b) => b.customerId), ...subscriptions.map((s) => s.customerId)]).size;
    const byStatus = {};
    bookings.forEach((b) => { byStatus[b.status] = (byStatus[b.status] || 0) + 1; });
    const byCategory = {};
    bookings.forEach((b) => { byCategory[b.categoryId] = (byCategory[b.categoryId] || 0) + 1; });
    const byLocality = {};
    bookings.forEach((b) => { if (b.location) byLocality[b.location] = (byLocality[b.location] || 0) + 1; });
    const ratings = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: reviews.filter((r) => Math.round(r.rating) === star).length,
    }));
    const acceptance = workers.map((w) => {
      const wb = bookings.filter((b) => b.workerId === w.id);
      const ok = wb.filter((b) => !["pending", "declined"].includes(b.status)).length;
      return { name: w.name, rate: wb.length ? Math.round((ok / wb.length) * 100) : 0, jobs: wb.length };
    }).sort((a, b) => b.rate - a.rate).slice(0, 6);
    // mock monthly trend (last 6 months from booking dates)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleString("en-IN", { month: "short" }) });
    }
    const trend = months.map((m) => ({
      ...m,
      bookings: bookings.filter((b) => (b.date || "").startsWith(m.key)).length,
      earnings: completed.filter((b) => (b.date || "").startsWith(m.key)).reduce((s, b) => s + b.price, 0),
    }));
    return { completed, customers, byStatus, byCategory, byLocality, ratings, acceptance, trend };
  }, [workers, bookings, subscriptions, reviews]);

  const maxStatus = Math.max(1, ...Object.values(stats.byStatus));
  const maxCat = Math.max(1, ...Object.values(stats.byCategory));
  const maxTrend = Math.max(1, ...stats.trend.map((t) => t.bookings));
  const maxRating = Math.max(1, ...stats.ratings.map((r) => r.count));

  // ---------- API (real) path — DB-derived dashboard stats ----------
  if (isApiAdmin) {
    if (apiError) return <PageShell><PageHeader title="Platform analytics" /><p className="mt-6 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">{apiError}</p></PageShell>;
    if (!apiStats) return <PageShell><PageHeader title="Platform analytics" /><p className="mt-6 text-sm text-gw-muted">Loading…</p></PageShell>;
    const byStatus = apiStats.bookings_by_status || {};
    const maxS = Math.max(1, ...Object.values(byStatus));
    return (
      <PageShell>
        <PageHeader title="Platform analytics" subtitle="Live figures from PostgreSQL." />
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total users" value={apiStats.total_users} icon={<Users size={18} className="text-gw-primary" />} />
          <StatCard label="Customers" value={apiStats.total_customers} icon={<Users size={18} className="text-gw-info" />} />
          <StatCard label="Workers" value={apiStats.total_workers} icon={<Briefcase size={18} className="text-gw-success" />} />
          <StatCard label="Pending approvals" value={apiStats.pending_workers} icon={<CalendarCheck size={18} className="text-gw-accent" />} />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Verified workers" value={apiStats.verified_workers} icon={<Star size={18} className="text-gw-primary" />} />
          <StatCard label="Rejected workers" value={apiStats.rejected_workers} icon={<Star size={18} className="text-gw-danger" />} />
          <StatCard label="Total bookings" value={apiStats.total_bookings} icon={<CalendarCheck size={18} className="text-gw-success" />} />
          <StatCard label="Completed" value={byStatus.completed || 0} icon={<TrendingUp size={18} className="text-gw-info" />} />
        </div>
        <Card className="mt-6">
          <h2 className="text-base font-semibold text-gw-text">Bookings by status</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(byStatus).sort((a, b) => b[1] - a[1]).map(([s, n]) => (
              <Bar key={s} label={BOOKING_STATUS_LABEL[s] || s} value={n} max={maxS} />
            ))}
            {Object.keys(byStatus).length === 0 && <p className="text-sm text-gw-muted">No bookings yet.</p>}
          </div>
        </Card>
        <Card className="mt-6">
          <h2 className="text-base font-semibold text-gw-text">Worker verification pipeline</h2>
          <div className="mt-4 space-y-3">
            <Bar label="Pending" value={apiStats.pending_workers} max={Math.max(1, apiStats.total_workers)} />
            <Bar label="Verified" value={apiStats.verified_workers} max={Math.max(1, apiStats.total_workers)} />
            <Bar label="Rejected" value={apiStats.rejected_workers} max={Math.max(1, apiStats.total_workers)} />
          </div>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader title="Platform analytics" subtitle="Mock metrics computed from current data — replace with backend aggregates in Phase 5." />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Customers" value={stats.customers} icon={<Users size={18} className="text-gw-primary" />} />
        <StatCard label="Workers" value={workers.length} icon={<Briefcase size={18} className="text-gw-info" />} />
        <StatCard label="Bookings" value={bookings.length} icon={<CalendarCheck size={18} className="text-gw-success" />} />
        <StatCard label="Active subscriptions" value={subscriptions.filter((s) => s.status === "active").length} icon={<RefreshCw size={18} className="text-gw-accent" />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text"><TrendingUp size={17} className="text-gw-primary" /> Booking trend (6 months)</h2>
          <div className="mt-4 flex h-40 items-end gap-3">
            {stats.trend.map((t) => (
              <div key={t.key} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-semibold text-gw-text">{t.bookings}</span>
                <div className="flex w-full flex-col justify-end rounded-t-md bg-gw-peach" style={{ height: "100%" }}>
                  <div className="w-full rounded-t-md bg-gw-primary" style={{ height: `${(t.bookings / maxTrend) * 100}%`, minHeight: t.bookings ? "4px" : 0 }} />
                </div>
                <span className="text-xs text-gw-muted">{t.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-gw-muted">Completed-job value this period: ₹{stats.trend.reduce((s, t) => s + t.earnings, 0)}</p>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-gw-text">Bookings by status</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(stats.byStatus).sort((a, b) => b[1] - a[1]).map(([s, n]) => (
              <Bar key={s} label={BOOKING_STATUS_LABEL[s] || s} value={n} max={maxStatus} />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-gw-text">Popular categories</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => (
              <Bar key={id} label={getCategory(id)?.name || id} value={n} max={maxCat} />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text"><Star size={16} className="text-gw-accent" /> Customer satisfaction</h2>
          <div className="mt-4 space-y-3">
            {stats.ratings.map((r) => (
              <Bar key={r.star} label={`${r.star} ★`} value={r.count} max={maxRating} />
            ))}
          </div>
          <p className="mt-3 text-xs text-gw-muted">
            {reviews.length} reviews · {reports.filter((r) => (r.status || "open") === "open").length} open reports
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-gw-text">Worker acceptance rates</h2>
          <div className="mt-4 space-y-3">
            {stats.acceptance.map((a) => (
              <Bar key={a.name} label={`${a.name} (${a.jobs} jobs)`} value={a.rate} max={100} suffix="%" />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-gw-text">Locality-wise activity</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(stats.byLocality).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
              const loc = getPlace(id);
              return <Bar key={id} label={loc ? loc.name : id} value={n} max={Math.max(1, ...Object.values(stats.byLocality))} />;
            })}
            {Object.keys(stats.byLocality).length === 0 && <p className="text-sm text-gw-muted">No location-tagged bookings yet.</p>}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="text-base font-semibold text-gw-text">Category catalogue health</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Badge key={c.id} tone={c.active === false ? "gray" : "green"}>{c.name}{c.active === false ? " (off)" : ""}</Badge>
          ))}
        </div>
      </Card>
    </PageShell>
  );
}
