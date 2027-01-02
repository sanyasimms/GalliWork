import React, { useMemo } from "react";
import { Pause, Play, SkipForward } from "lucide-react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../components/BookingBits";

const STATUS_TONE = { active: "green", paused: "amber", cancelled: "gray" };

export default function WorkerSubscriptions() {
  const {
    subscriptions, toggleSubscriptionPause, setSubscriptionStatus, skipNextSubscription, myWorkerId, apiUser,
  } = useApp();

  const mine = useMemo(
    () => subscriptions.filter((s) => s.workerId === myWorkerId),
    [subscriptions]
  );

  // Recurring subscriptions are not backed by the API yet — show an honest
  // coming-soon state for real accounts instead of mock records.
  if (apiUser) {
    return (
      <PageShell>
        <PageHeader title="Customer subscriptions" subtitle="Recurring bookings" />
        <Card className="mt-6 max-w-lg p-6">
          <h2 className="text-base font-semibold text-gw-text">Coming soon</h2>
          <p className="mt-2 text-sm text-gw-muted">
            Recurring subscription bookings are not available yet. When they launch, customers will be able to
            schedule repeat services and they'll appear here automatically.
          </p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="Customer subscriptions"
        subtitle="Recurring bookings customers have with you. Each run creates a booking you can accept or decline."
      />
      <div className="mt-6 space-y-4">
        {mine.length === 0 ? (
          <EmptyState title="No subscriptions" message="When customers set up recurring services with you, they'll appear here." />
        ) : (
          mine.map((s) => {
            return (
              <Card key={s.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gw-text">{s.service}</span>
                      <Badge tone={STATUS_TONE[s.status] || "gray"}>{s.status}</Badge>
                      {s.skipNext && <Badge tone="blue">next skipped</Badge>}
                    </div>
                    <div className="mt-1 text-sm text-gw-muted">
                      {s.customer} · {s.schedule} · {s.preferredTime}
                    </div>
                    <div className="mt-0.5 text-xs text-gw-muted">
                      {s.nextRun ? `Next run: ${formatDateTime(s.nextRun)}` : "No upcoming run"}
                      {s.note && ` · ${s.note}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {s.status === "active" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => toggleSubscriptionPause(s.id)}>
                          <Pause size={14} /> Pause
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => skipNextSubscription(s.id)}>
                          <SkipForward size={14} /> Skip next
                        </Button>
                      </>
                    )}
                    {s.status === "paused" && (
                      <Button size="sm" onClick={() => toggleSubscriptionPause(s.id)}>
                        <Play size={14} /> Resume
                      </Button>
                    )}
                    {s.status !== "cancelled" && (
                      <Button size="sm" variant="danger" onClick={() => setSubscriptionStatus(s.id, "cancelled")}>
                        End subscription
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
