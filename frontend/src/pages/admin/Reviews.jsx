import React, { useState } from "react";
import { EyeOff, RotateCcw } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getWorker } from "../../data/workers";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Stars from "../../components/ui/Stars";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../components/BookingBits";

export default function AdminReviews() {
  const { reviews, moderateReview, logModeration, apiUser } = useApp();
  const [showHidden, setShowHidden] = useState(false);

  const visible = reviews.filter((r) => showHidden || !r.hidden);
  const hiddenCount = reviews.filter((r) => r.hidden).length;

  const act = (r, action) => {
    moderateReview(r.id, action);
    logModeration({ actor: "admin", action: `review-${action === "hide" ? "hidden" : "restored"}`, targetId: r.id, targetName: r.customer, detail: r.text?.slice(0, 80) });
  };

  // No backend for this admin surface yet — honest coming-soon for real admins.
  if (apiUser?.role === "admin") {
    return (
      <PageShell>
        <PageHeader title="Review moderation" />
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
        title="Review moderation"
        subtitle={`${reviews.length - hiddenCount} visible · ${hiddenCount} hidden`}
        actions={
          <Button variant="outline" onClick={() => setShowHidden((v) => !v)}>
            {showHidden ? "Hide hidden reviews" : "Show hidden reviews"}
          </Button>
        }
      />

      <div className="mt-6 space-y-3">
        {visible.length === 0 ? (
          <EmptyState title="No reviews" message="Reviews submitted after completed bookings appear here." />
        ) : (
          visible.map((r) => {
            const worker = getWorker(r.workerId);
            return (
              <Card key={r.id} className={r.hidden ? "opacity-60" : ""}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-gw-text">{r.customer}</span>
                      <span className="text-xs text-gw-muted">on {worker?.name || r.workerId}</span>
                      {r.hidden && <Badge tone="red">hidden</Badge>}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <Stars value={r.rating} size={13} />
                      <span className="text-xs text-gw-muted">{r.date} · {r.category}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-gw-muted">{r.text}</p>
                    {r.response && (
                      <p className="mt-2 rounded-btn bg-gw-peach px-3 py-2 text-xs text-gw-muted">
                        <span className="font-semibold text-gw-primary">Worker reply:</span> {r.response}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {r.hidden ? (
                      <Button size="sm" variant="outline" onClick={() => act(r, "show")}>
                        <RotateCcw size={14} /> Restore
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => act(r, "hide")}>
                        <EyeOff size={14} /> Hide
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
      <p className="mt-4 text-xs text-gw-muted">Every moderation action is recorded in the moderation log with actor, action and timestamp.</p>
    </PageShell>
  );
}
