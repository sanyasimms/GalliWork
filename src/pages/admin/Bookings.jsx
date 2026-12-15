import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import SearchInput from "../../components/ui/SearchInput";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, formatDateTime } from "../../components/BookingBits";

const STATUS_OPTIONS = ["all", "pending", "accepted", "on-the-way", "in-progress", "completed", "cancelled", "declined"];

export default function AdminBookings() {
  const { bookings, getWorker, setBookingStatus } = useApp();
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...bookings]
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .filter((b) => {
        if (status !== "all" && b.status !== status) return false;
        if (category !== "all" && b.categoryId !== category) return false;
        if (q && ![b.id, b.customer, b.service, getWorker(b.workerId)?.name || ""].join(" ").toLowerCase().includes(q)) return false;
        return true;
      });
  }, [bookings, status, category, query, getWorker]);

  const disputes = bookings.filter((b) => b.status === "cancelled" || b.payment?.status === "refunded");

  return (
    <PageShell>
      <PageHeader
        title="Booking monitoring"
        subtitle={`${visible.length} bookings · ${disputes.length} cancellations/refunds flagged`}
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
        <SearchInput value={query} onChange={setQuery} placeholder="Search ID, customer, worker…" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>)}
        </Select>
        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </div>

      <Card className="mt-4 overflow-x-auto p-0">
        {visible.length === 0 ? (
          <div className="p-6"><EmptyState title="No bookings match" message="Adjust the filters to see more results." /></div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-gw-border text-left text-xs uppercase tracking-wide text-gw-muted">
                <th className="px-4 py-3">Booking</th><th className="px-4 py-3">Customer → Worker</th>
                <th className="px-4 py-3">Service</th><th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => {
                const worker = getWorker(b.workerId);
                const cat = getCategory(b.categoryId);
                const open = expanded === b.id;
                return (
                  <React.Fragment key={b.id}>
                    <tr className="border-b border-gw-border/60 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-gw-text">{b.id}{b.urgent && <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">URGENT</span>}</td>
                      <td className="px-4 py-3 text-gw-muted">{b.customer} → {worker?.name || b.workerId}</td>
                      <td className="px-4 py-3 text-gw-muted">{cat?.name || b.categoryId} · {b.service}</td>
                      <td className="px-4 py-3 text-gw-muted">{b.date} {b.timeSlot}</td>
                      <td className="px-4 py-3 font-medium text-gw-text">₹{b.price}</td>
                      <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setExpanded(open ? null : b.id)} className="rounded-btn p-1.5 text-gw-muted hover:bg-slate-100" aria-label="Toggle details">
                          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-slate-50">
                        <td colSpan={7} className="px-4 py-4">
                          <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <div className="text-xs font-semibold uppercase text-gw-muted">Details</div>
                              <p className="mt-1 text-gw-muted">Type: {b.type} · Created {formatDateTime(b.createdAt)}</p>
                              {b.microTask && <p className="text-gw-muted">Items: {b.microTask.items} · {b.microTask.pickup || "—"}</p>}
                              {b.scheduled?.description && <p className="text-gw-muted">Work: {b.scheduled.description}</p>}
                              {b.notes && <p className="text-gw-muted">Notes: {b.notes}</p>}
                            </div>
                            <div>
                              <div className="text-xs font-semibold uppercase text-gw-muted">Payment</div>
                              <p className="mt-1 text-gw-muted">{b.payment?.method} · {b.payment?.status} · ₹{b.payment?.amount ?? b.price}</p>
                            </div>
                            <div>
                              <div className="text-xs font-semibold uppercase text-gw-muted">Status control</div>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                {!["completed", "cancelled", "declined"].includes(b.status) && (
                                  <>
                                    <button onClick={() => setBookingStatus(b.id, "cancelled")} className="rounded-btn border border-gw-border bg-white px-2 py-1 text-xs font-medium text-gw-danger hover:bg-red-50">Force cancel</button>
                                    {b.status !== "completed" && (
                                      <button onClick={() => setBookingStatus(b.id, "completed")} className="rounded-btn border border-gw-border bg-white px-2 py-1 text-xs font-medium text-gw-primary hover:bg-gw-peach">Mark completed</button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-semibold uppercase text-gw-muted">Disputes</div>
                              <p className="mt-1 text-gw-muted">
                                {b.status === "cancelled" ? "Cancelled — check for complaints in Reports." : b.payment?.status === "refunded" ? "Refund recorded." : "No dispute flags."}
                              </p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </PageShell>
  );
}
