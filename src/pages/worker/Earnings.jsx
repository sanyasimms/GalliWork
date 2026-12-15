import React, { useMemo } from "react";
import { useApp } from "../../store/AppContext";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import Badge from "../../components/ui/Badge";
import { BookingStatusBadge } from "../../components/BookingBits";
import { Wallet, CalendarCheck, Clock, BadgePercent, IndianRupee } from "lucide-react";

export default function Earnings() {
  const { bookings, getWorker, myWorkerId } = useApp();
  const worker = getWorker(myWorkerId);

  const mine = useMemo(() => bookings.filter((b) => b.workerId === myWorkerId), [bookings]);
  const completed = mine.filter((b) => b.status === "completed");
  const pending = mine.filter((b) => ["pending", "accepted", "on-the-way", "in-progress"].includes(b.status));

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStr = now.toISOString().slice(0, 7);

  const todayEarnings = completed.filter((b) => b.date === todayStr).reduce((s, b) => s + b.price, 0);
  const monthEarnings = completed.filter((b) => (b.date || "").startsWith(monthStr)).reduce((s, b) => s + b.price, 0);
  const totalEarnings = completed.reduce((s, b) => s + b.price, 0);
  const pendingValue = pending.reduce((s, b) => s + b.price, 0);

  const byService = useMemo(() => {
    const map = {};
    completed.forEach((b) => {
      const key = b.service;
      map[key] = (map[key] || 0) + b.price;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [completed]);
  const maxService = byService[0]?.[1] || 1;

  const paidCount = completed.filter((b) => b.payment?.status === "paid").length;
  const decided = mine.filter((b) => ["accepted", "declined", "completed", "cancelled"].includes(b.status) || b.status === "pending");
  const acceptedCount = mine.filter((b) => b.status !== "pending" && b.status !== "declined").length;
  const acceptanceRate = decided.length ? Math.round((acceptedCount / decided.length) * 100) : 0;

  const payments = completed
    .filter((b) => b.payment?.status === "paid")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 8);

  return (
    <PageShell>
      <PageHeader
        title="Earnings"
        subtitle="Zero commission — you keep 100% of every payment. GalliWork only records payment status."
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Today's earnings" value={`₹${todayEarnings}`} icon={<Wallet size={18} className="text-gw-success" />} />
        <StatCard label="This month" value={`₹${monthEarnings}`} icon={<CalendarCheck size={18} className="text-gw-primary" />} />
        <StatCard label="All-time earnings" value={`₹${totalEarnings}`} icon={<IndianRupee size={18} className="text-gw-info" />} />
        <StatCard label="Pending value" value={`₹${pendingValue}`} icon={<Clock size={18} className="text-gw-accent" />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-gw-text">Earnings by service</h2>
          {byService.length === 0 ? (
            <p className="mt-3 text-sm text-gw-muted">No completed jobs yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {byService.map(([service, amount]) => (
                <div key={service}>
                  <div className="flex justify-between text-sm">
                    <span className="text-gw-text">{service}</span>
                    <span className="font-semibold text-gw-text">₹{amount}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gw-primary" style={{ width: `${(amount / maxService) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex items-center gap-2 rounded-btn bg-gw-peach p-3 text-xs text-gw-muted">
            <BadgePercent size={14} className="text-gw-primary" />
            Commission charged by GalliWork: <span className="font-semibold text-gw-text">₹0</span>. Payments settle directly with customers.
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-gw-text">Performance</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ["Completed jobs", completed.length],
              ["Pending bookings", pending.length],
              ["Payments recorded", `${paidCount}/${completed.length}`],
              ["Acceptance rate", `${acceptanceRate}%`],
              ["Average rating", worker ? `${worker.rating.toFixed(1)} / 5` : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-gw-border/60 py-2 last:border-0">
                <dt className="text-gw-muted">{k}</dt>
                <dd className="font-semibold text-gw-text">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="text-base font-semibold text-gw-text">Recent payments</h2>
        {payments.length === 0 ? (
          <p className="mt-3 text-sm text-gw-muted">No payments recorded yet. Mark bookings as paid after collecting via UPI or cash.</p>
        ) : (
          <div className="mt-3 divide-y divide-gw-border/60">
            {payments.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium text-gw-text">{b.id}</span>
                  <span className="ml-2 text-gw-muted">{b.service} · {b.customer}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={b.payment.method === "UPI" ? "blue" : "amber"}>{b.payment.method}</Badge>
                  <span className="font-semibold text-gw-text">₹{b.payment.amount}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </PageShell>
  );
}
