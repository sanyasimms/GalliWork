import React, { useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, formatDateTime } from "../../components/BookingBits";

const TABS = [
  { key: "pending", label: "New requests" },
  { key: "all", label: "All bookings" },
];

export default function Requests() {
  const { bookings, setBookingStatus, myWorkerId, isApiWorker, workerBookings, workerBookingAction, apiWorkerStatus } = useApp();
  const [tab, setTab] = useState("pending");
  const [declineFor, setDeclineFor] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [actionErr, setActionErr] = useState("");

  const mine = isApiWorker ? workerBookings : bookings.filter((b) => b.workerId === myWorkerId);
  const visible = tab === "pending" ? mine.filter((b) => b.status === "pending") : mine;

  const respond = async (id, status) => {
    setActionErr("");
    if (isApiWorker) {
      const action = status === "accepted" ? "accept" : status === "declined" ? "reject" : status;
      try { await workerBookingAction(id, action); } catch (e) { setActionErr(e.message); }
    } else {
      setBookingStatus(id, status);
    }
    setDeclineFor(null);
    setDeclineReason("");
  };

  return (
    <PageShell>
      <PageHeader
        title="Booking requests"
        subtitle="Review incoming requests and accept or decline them. Customers are notified of your response."
      />
      <div className="mt-5"><Tabs items={TABS} active={tab} onChange={setTab} /></div>

      {isApiWorker && apiWorkerStatus === "loading" && <p className="mt-4 text-sm text-gw-muted">Loading bookings…</p>}
      {actionErr && <p className="mt-3 text-sm font-medium text-gw-danger">{actionErr}</p>}
      <div className="mt-4 space-y-4">
        {visible.length === 0 && !(isApiWorker && apiWorkerStatus === "loading") ? (
          <EmptyState
            title={tab === "pending" ? "No pending requests" : "No bookings yet"}
            message={tab === "pending" ? "New booking requests will appear here." : "Completed and past bookings show under All bookings."}
          />
        ) : (
          visible.map((b) => {
            const cat = getCategory(b.categoryId);
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-gw-text">{b.id}</span>
                      <BookingStatusBadge status={b.status} />
                      {b.urgent && <Badge tone="red">urgent</Badge>}
                      <Badge tone="gray">{b.type}</Badge>
                    </div>
                    <div className="mt-1 text-sm text-gw-text">
                      {cat ? cat.name : b.categoryId} · {b.service}
                    </div>
                    <div className="mt-1 text-sm text-gw-muted">
                      {b.customer} · requested {formatDateTime(b.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-gw-text">₹{b.price}</div>
                    <div className="text-xs text-gw-muted">{b.payment?.method} · {b.payment?.status}</div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 rounded-btn bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div><span className="text-gw-muted">Scheduled:</span> <span className="font-medium text-gw-text">{b.date} · {b.timeSlot}</span></div>
                  {b.microTask && <div><span className="text-gw-muted">Items:</span> <span className="font-medium text-gw-text">{b.microTask.items}{b.microTask.pickup ? ` · ${b.microTask.pickup}` : ""}</span></div>}
                  {b.scheduled?.description && <div className="sm:col-span-2"><span className="text-gw-muted">Work needed:</span> <span className="font-medium text-gw-text">{b.scheduled.description}</span></div>}
                  {b.microTask?.notes && <div className="sm:col-span-2"><span className="text-gw-muted">Item notes:</span> <span className="font-medium text-gw-text">{b.microTask.notes}</span></div>}
                  {b.notes && <div className="sm:col-span-2"><span className="text-gw-muted">Customer notes:</span> <span className="font-medium text-gw-text">{b.notes}</span></div>}
                </div>

                {b.status === "pending" && (
                  <div className="mt-4">
                    {declineFor === b.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          placeholder="Reason (optional)"
                          className="flex-1 rounded-btn border border-gw-border px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
                        />
                        <Button size="sm" variant="danger" onClick={() => respond(b.id, "declined")}>Confirm decline</Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeclineFor(null)}>Back</Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button onClick={() => respond(b.id, "accepted")}>Accept request</Button>
                        <Button variant="outline" onClick={() => setDeclineFor(b.id)}>Decline</Button>
                      </div>
                    )}
                  </div>
                )}
                {isApiWorker && b.status === "accepted" && (
                  <div className="mt-4">
                    <Button size="sm" onClick={async () => { setActionErr(""); try { await workerBookingAction(b.id, "complete"); } catch (e) { setActionErr(e.message); } }}>Mark completed</Button>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
