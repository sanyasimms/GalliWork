import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { MapPin, MessageSquare } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Tabs from "../../components/ui/Tabs";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, NEXT_STATUS, NEXT_LABEL, formatDateTime, ACTIVE_STATUSES } from "../../components/BookingBits";

const TABS = [
  { key: "active", label: "Active jobs" },
  { key: "completed", label: "Completed" },
  { key: "all", label: "All" },
];

// API-backed jobs list — backend lifecycle is pending→accepted→completed
// (plus rejected/cancelled); there are no on-the-way/in-progress states.
function ApiJobs() {
  const { workerBookings, workerBookingAction, apiWorkerStatus } = useApp();
  const [tab, setTab] = useState("active");
  const [err, setErr] = useState("");
  const visible = workerBookings.filter((b) => {
    if (tab === "active") return b.status === "accepted";
    if (tab === "completed") return b.status === "completed";
    return true;
  });
  const act = async (id, action) => { setErr(""); try { await workerBookingAction(id, action); } catch (e) { setErr(e.message); } };
  return (
    <PageShell>
      <PageHeader title="My jobs" subtitle="Accepted bookings appear here. Mark a job completed when the work is done." />
      {err && <p className="mt-3 text-sm font-medium text-gw-danger">{err}</p>}
      <div className="mt-5"><Tabs items={TABS} active={tab} onChange={setTab} /></div>
      <div className="mt-4 space-y-4">
        {apiWorkerStatus === "loading" && <p className="text-sm text-gw-muted">Loading jobs…</p>}
        {apiWorkerStatus !== "loading" && visible.length === 0 && <EmptyState title="No jobs here" message="Accepted bookings will appear as jobs you can update." />}
        {visible.map((b) => (
          <Card key={b.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-gw-text">{b.bookingNumber}</span>
                  <BookingStatusBadge status={b.status} />
                </div>
                <div className="mt-1 text-sm text-gw-text">{b.service} · {b.customer}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gw-muted">
                  <span>{b.date} · {b.timeSlot}</span>
                  <span className="inline-flex items-center gap-1"><MapPin size={11} /> {b.serviceAddress || "address on booking"}</span>
                  <span>Booked {formatDateTime(b.createdAt)}</span>
                </div>
                {b.items?.length > 0 && (
                  <div className="mt-2 text-xs text-gw-muted">{b.items.map((i) => `${i.service} ×${i.qty}`).join(" · ")}</div>
                )}
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-gw-text">₹{b.price}</div>
                <div className="text-xs text-gw-muted">{b.payment?.method} · {b.payment?.status}</div>
              </div>
            </div>
            {b.notes && <div className="mt-3 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted"><span className="font-medium text-gw-text">Notes:</span> {b.notes}</div>}
            <div className="mt-4 flex flex-wrap gap-2">
              {b.status === "accepted" && <Button onClick={() => act(b.id, "complete")}>Mark completed</Button>}
              {b.status === "pending" && <Button onClick={() => act(b.id, "accept")}>Accept request</Button>}
              {["pending", "accepted"].includes(b.status) && <Button size="sm" variant="outline" onClick={() => act(b.id, "cancel")}>Cancel job</Button>}
            </div>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}

export default function Jobs() {
  const { bookings, setBookingStatus, recordPayment, myWorkerId, isApiWorker } = useApp();
  const [tab, setTab] = useState("active");

  const mine = useMemo(
    () => bookings.filter((b) => b.workerId === myWorkerId),
    [bookings]
  );
  const visible = mine.filter((b) => {
    if (tab === "active") return ACTIVE_STATUSES.includes(b.status);
    if (tab === "completed") return b.status === "completed";
    return true;
  });

  const earningsToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return mine.filter((b) => b.status === "completed" && b.date === today)
      .reduce((s, b) => s + (b.price || 0), 0);
  }, [mine]);

  if (isApiWorker) return <ApiJobs />;

  return (
    <PageShell>
      <PageHeader
        title="My jobs"
        subtitle={`Update job progress as work happens. Today's completed earnings: ₹${earningsToday}.`}
      />
      <div className="mt-5"><Tabs items={TABS} active={tab} onChange={setTab} /></div>

      <div className="mt-4 space-y-4">
        {visible.length === 0 ? (
          <EmptyState title="No jobs here" message="Accepted bookings will appear as jobs you can update." />
        ) : (
          visible.map((b) => {
            const cat = getCategory(b.categoryId);
            const next = NEXT_STATUS[b.status];
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-gw-text">{b.id}</span>
                      <BookingStatusBadge status={b.status} />
                      {b.urgent && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">urgent</span>}
                    </div>
                    <div className="mt-1 text-sm text-gw-text">
                      {cat ? cat.name : b.categoryId} · {b.service} · {b.customer}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gw-muted">
                      <span>{b.date} · {b.timeSlot}</span>
                      <span className="inline-flex items-center gap-1"><MapPin size={11} /> {b.location || "local"}</span>
                      <span>Booked {formatDateTime(b.createdAt)}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-gw-text">₹{b.price}</div>
                    <div className="text-xs text-gw-muted">{b.payment?.method} · {b.payment?.status}</div>
                  </div>
                </div>

                {(b.microTask || b.scheduled?.description || b.notes) && (
                  <div className="mt-3 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
                    {b.microTask && <div>{b.microTask.items} item(s){b.microTask.pickup ? ` · ${b.microTask.pickup}` : ""}{b.microTask.notes ? ` — ${b.microTask.notes}` : ""}</div>}
                    {b.scheduled?.description && <div>{b.scheduled.description}</div>}
                    {b.notes && <div className="mt-1"><span className="font-medium text-gw-text">Notes:</span> {b.notes}</div>}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {next && (
                    <Button onClick={() => setBookingStatus(b.id, next)}>
                      {NEXT_LABEL[b.status]}
                    </Button>
                  )}
                  {b.status === "completed" && b.payment?.status !== "paid" && (
                    <>
                      <Button size="sm" onClick={() => recordPayment(b.id, "UPI")}>Received UPI</Button>
                      <Button size="sm" variant="outline" onClick={() => recordPayment(b.id, "Cash")}>Received cash</Button>
                    </>
                  )}
                  {["pending", "accepted", "on-the-way"].includes(b.status) && (
                    <Button size="sm" variant="outline" onClick={() => setBookingStatus(b.id, "cancelled")}>Cancel job</Button>
                  )}
                  <Link to={`/partner/jobs/${b.id}`} className="inline-flex items-center gap-1 text-sm text-gw-muted hover:text-gw-primary">
                    <MessageSquare size={14} /> Open booking & chat
                  </Link>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
