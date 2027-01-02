import React, { useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { getWorker } from "../../data/workers";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../components/BookingBits";

const TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "paused", label: "Paused" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_TONE = { active: "green", paused: "amber", cancelled: "gray" };

export default function AdminSubscriptions() {
  const { subscriptions, apiUser } = useApp();
  const [tab, setTab] = useState("all");

  const visible = subscriptions.filter((s) => tab === "all" || s.status === tab);
  const skipped = subscriptions.filter((s) => s.skipNext);
  const upcoming = subscriptions
    .filter((s) => s.status === "active" && s.nextRun)
    .sort((a, b) => a.nextRun.localeCompare(b.nextRun));

  const stats = useMemo(() => ({
    active: subscriptions.filter((s) => s.status === "active").length,
    paused: subscriptions.filter((s) => s.status === "paused").length,
    cancelled: subscriptions.filter((s) => s.status === "cancelled").length,
  }), [subscriptions]);

  // No backend for this admin surface yet — honest coming-soon for real admins.
  if (apiUser?.role === "admin") {
    return (
      <PageShell>
        <PageHeader title="Subscriptions" />
        <Card className="mt-6 max-w-lg p-6">
          <h2 className="text-base font-semibold text-gw-text">Coming soon</h2>
          <p className="mt-2 text-sm text-gw-muted">This admin view is not connected to the backend yet.</p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="Subscription monitoring"
        subtitle={`${stats.active} active · ${stats.paused} paused · ${stats.cancelled} cancelled · ${skipped.length} with skipped next run`}
      />
      <div className="mt-5"><Tabs items={TABS} active={tab} onChange={setTab} /></div>

      {tab === "all" && (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Card><div className="text-sm text-gw-muted">Upcoming runs (next 7)</div><div className="mt-1 text-2xl font-bold text-gw-text">{upcoming.length}</div></Card>
          <Card><div className="text-sm text-gw-muted">Skipped next cycle</div><div className="mt-1 text-2xl font-bold text-gw-text">{skipped.length}</div></Card>
          <Card><div className="text-sm text-gw-muted">Total subscriptions</div><div className="mt-1 text-2xl font-bold text-gw-text">{subscriptions.length}</div></Card>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {visible.length === 0 ? (
          <EmptyState title="No subscriptions" message="Recurring customer bookings appear here." />
        ) : (
          visible.map((s) => {
            const worker = getWorker(s.workerId);
            return (
              <Card key={s.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gw-text">{s.id}</span>
                      <Badge tone={STATUS_TONE[s.status]}>{s.status}</Badge>
                      {s.skipNext && <Badge tone="blue">skip next</Badge>}
                    </div>
                    <div className="mt-1 text-sm text-gw-muted">
                      {s.customer} ↔ {worker?.name || s.workerId} · {s.service}
                    </div>
                    <div className="mt-0.5 text-xs text-gw-muted">
                      {s.schedule} · {s.preferredTime} · started {s.startDate}
                      {s.nextRun && ` · next run ${formatDateTime(s.nextRun)}`}
                    </div>
                  </div>
                  {s.status === "active" && s.nextRun && new Date(s.nextRun) < new Date(Date.now() + 7 * 86400000) && (
                    <Badge tone="amber">due soon</Badge>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
      <p className="mt-4 text-xs text-gw-muted">
        In production, APScheduler execution logs and idempotency keys prevent duplicate subscription bookings. Mock data shows schedule state only.
      </p>
    </PageShell>
  );
}
