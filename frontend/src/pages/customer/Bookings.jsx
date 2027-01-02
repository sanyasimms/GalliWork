import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { useApp } from "../../store/AppContext";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Tabs from "../../components/ui/Tabs";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, CategoryName, ACTIVE_STATUSES, OPEN_STATUSES } from "../../components/BookingBits";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function CustomerBookings() {
  const { bookings, getWorker, setBookingStatus, recordPayment, myCustomerId, isApiCustomerSession, apiBookings, apiCustomerStatus, cancelApiBooking } = useApp();
  const [tab, setTab] = useState("all");

  const mine = isApiCustomerSession ? apiBookings : bookings.filter((b) => b.customerId === myCustomerId);

  const visible = mine.filter((b) => {
    if (tab === "all") return true;
    if (tab === "active") return ACTIVE_STATUSES.includes(b.status);
    if (tab === "completed") return b.status === "completed";
    return ["cancelled", "declined"].includes(b.status);
  });

  return (
    <PageShell>
      <PageHeader title="My bookings" subtitle="Track, manage and pay for your bookings. Payments go directly to the worker." />
      <div className="mt-5"><Tabs items={FILTERS} active={tab} onChange={setTab} /></div>

      {isApiCustomerSession && apiCustomerStatus === "loading" && <p className="mt-4 text-sm text-gw-muted">Loading bookings…</p>}
      <div className="mt-4 space-y-3">
        {visible.length === 0 && !(isApiCustomerSession && apiCustomerStatus === "loading") ? (
          <EmptyState
            title="No bookings here"
            message="Bookings you create will show up in this list."
            action={<Link to="/discover"><Button>Find workers</Button></Link>}
          />
        ) : (
          visible.map((b) => {
            const worker = b._api ? { name: b.workerName } : getWorker(b.workerId);
            return (
              <Card key={b.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/customer/bookings/${b.id}`} className="font-semibold text-gw-text hover:text-gw-primary">
                        {b.id}
                      </Link>
                      <BookingStatusBadge status={b.status} />
                      {b.urgent && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">urgent</span>}
                    </div>
                    <div className="mt-1 text-sm text-gw-muted">
                      <CategoryName id={b.categoryId} /> · {b.service}
                      {worker && ` · ${worker.name}`}
                    </div>
                    <div className="mt-0.5 text-xs text-gw-muted">
                      {b.date} · {b.timeSlot} · {b.type}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold text-gw-text">₹{b.price}</div>
                    <div className="text-xs text-gw-muted">
                      {b.payment?.method} · {b.payment?.status}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={`/customer/bookings/${b.id}`}><Button size="sm" variant="outline">Details</Button></Link>
                  {OPEN_STATUSES.includes(b.status) && (
                    <Button size="sm" variant="danger" onClick={() => (b._api ? cancelApiBooking(b.id) : setBookingStatus(b.id, "cancelled"))}>Cancel</Button>
                  )}
                  {!b._api && ["accepted", "on-the-way", "in-progress", "completed"].includes(b.status) && b.payment?.status !== "paid" && (
                    <>
                      <Button size="sm" onClick={() => recordPayment(b.id, "UPI")}>Paid via UPI</Button>
                      <Button size="sm" variant="outline" onClick={() => recordPayment(b.id, "Cash")}>Paid cash</Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
