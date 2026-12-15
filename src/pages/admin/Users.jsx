import React, { useMemo, useState } from "react";
import { Search, UserX, UserCheck, ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import SearchInput from "../../components/ui/SearchInput";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, formatDateTime } from "../../components/BookingBits";
import { getCategory } from "../../data/categories";

function deriveCustomers(bookings, subscriptions, users = []) {
  const map = new Map();
  [...bookings, ...subscriptions].forEach((b) => {
    if (!b.customerId) return;
    if (!map.has(b.customerId)) map.set(b.customerId, { id: b.customerId, name: b.customer || "Customer", phone: "—" });
  });
  users.filter((u) => u.role === "customer").forEach((u) => {
    map.set(u.id, { id: u.id, name: u.name, phone: u.phone, registered: true });
  });
  map.set("c1", { id: "c1", name: "Aarav Sharma", phone: "+91 90000 00001" });
  return [...map.values()];
}

export default function AdminUsers() {
  const { workers, bookings, subscriptions, users, accountState, setAccountStatus, getWorker } = useApp();
  const [tab, setTab] = useState("customers");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(null);

  const customers = useMemo(() => deriveCustomers(bookings, subscriptions, users), [bookings, subscriptions, users]);

  const q = query.trim().toLowerCase();
  const filteredCustomers = customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.includes(q));
  const filteredWorkers = workers.filter((w) => !q || w.name.toLowerCase().includes(q) || w.id.includes(q));

  const customerBookings = (id) => bookings.filter((b) => b.customerId === id);
  const workerBookings = (id) => bookings.filter((b) => b.workerId === id);

  const StatusBadge = ({ id }) => {
    const s = accountState(id);
    return <Badge tone={s === "active" ? "green" : "red"}>{s}</Badge>;
  };

  const ToggleButton = ({ id, kind }) => {
    const s = accountState(id);
    return s === "active" ? (
      <Button size="sm" variant="outline" onClick={() => setAccountStatus(id, "suspended")}>
        <UserX size={14} /> Suspend
      </Button>
    ) : (
      <Button size="sm" onClick={() => setAccountStatus(id, "active")}>
        <UserCheck size={14} /> Restore
      </Button>
    );
  };

  return (
    <PageShell>
      <PageHeader title="User management" subtitle="Customers and workers on the platform. Suspend or restore accounts; all actions are logged." />
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs items={[{ key: "customers", label: `Customers (${customers.length})` }, { key: "workers", label: `Workers (${workers.length})` }]} active={tab} onChange={setTab} />
        <div className="sm:w-72"><SearchInput value={query} onChange={setQuery} placeholder="Search by name or ID…" /></div>
      </div>

      <Card className="mt-4 overflow-x-auto p-0">
        {tab === "customers" ? (
          filteredCustomers.length === 0 ? (
            <div className="p-6"><EmptyState title="No customers found" /></div>
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-gw-border text-left text-xs uppercase tracking-wide text-gw-muted">
                  <th className="px-4 py-3">Customer</th><th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Bookings</th><th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => {
                  const cb = customerBookings(c.id);
                  const open = expanded === `c-${c.id}`;
                  return (
                    <React.Fragment key={c.id}>
                      <tr className="border-b border-gw-border/60 hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <button onClick={() => setExpanded(open ? null : `c-${c.id}`)} className="flex items-center gap-1 font-medium text-gw-text hover:text-gw-primary">
                            {c.name} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          <div className="text-xs text-gw-muted">{c.phone}</div>
                        </td>
                        <td className="px-4 py-3 text-gw-muted">{c.id}</td>
                        <td className="px-4 py-3">{cb.length}</td>
                        <td className="px-4 py-3"><StatusBadge id={c.id} /></td>
                        <td className="px-4 py-3 text-right"><ToggleButton id={c.id} /></td>
                      </tr>
                      {open && (
                        <tr className="bg-slate-50">
                          <td colSpan={5} className="px-4 py-3">
                            <div className="text-xs font-semibold uppercase text-gw-muted">Booking history</div>
                            {cb.length === 0 ? <p className="mt-1 text-sm text-gw-muted">No bookings.</p> : (
                              <div className="mt-1 space-y-1">
                                {cb.slice(0, 6).map((b) => (
                                  <div key={b.id} className="flex items-center justify-between text-sm">
                                    <span className="text-gw-text">{b.id} · {b.service}</span>
                                    <span className="flex items-center gap-2 text-gw-muted">
                                      {b.date} <BookingStatusBadge status={b.status} />
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )
        ) : (
          filteredWorkers.length === 0 ? (
            <div className="p-6"><EmptyState title="No workers found" /></div>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-gw-border text-left text-xs uppercase tracking-wide text-gw-muted">
                  <th className="px-4 py-3">Worker</th><th className="px-4 py-3">Categories</th>
                  <th className="px-4 py-3">Rating</th><th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Account</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredWorkers.map((w) => {
                  const wb = workerBookings(w.id);
                  const open = expanded === `w-${w.id}`;
                  return (
                    <React.Fragment key={w.id}>
                      <tr className="border-b border-gw-border/60 hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <button onClick={() => setExpanded(open ? null : `w-${w.id}`)} className="flex items-center gap-1 font-medium text-gw-text hover:text-gw-primary">
                            {w.name} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          <div className="text-xs text-gw-muted">{w.phone} · {w.location}</div>
                        </td>
                        <td className="px-4 py-3 text-gw-muted">{w.categories.map((c) => getCategory(c)?.name || c).join(", ")}</td>
                        <td className="px-4 py-3">{w.rating.toFixed(1)} ({w.reviewCount})</td>
                        <td className="px-4 py-3">
                          <Badge tone={w.identityVerified ? "green" : "amber"}>{w.identityVerified ? "verified" : "pending"}</Badge>
                        </td>
                        <td className="px-4 py-3"><StatusBadge id={w.id} /></td>
                        <td className="px-4 py-3 text-right"><ToggleButton id={w.id} /></td>
                      </tr>
                      {open && (
                        <tr className="bg-slate-50">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="grid gap-3 text-sm sm:grid-cols-2">
                              <div>
                                <div className="text-xs font-semibold uppercase text-gw-muted">Profile</div>
                                <p className="mt-1 text-gw-muted">{w.about}</p>
                                <div className="mt-1 text-xs text-gw-muted">Joined {w.joined} · serves {w.radiusKm} km · {w.hours.start}–{w.hours.end}</div>
                                {w.verificationRejection && <div className="mt-1 text-xs text-gw-danger">Verification rejected: {w.verificationRejection}</div>}
                              </div>
                              <div>
                                <div className="text-xs font-semibold uppercase text-gw-muted">Booking history ({wb.length})</div>
                                {wb.slice(0, 5).map((b) => (
                                  <div key={b.id} className="mt-1 flex items-center justify-between text-sm">
                                    <span className="text-gw-text">{b.id} · {b.service}</span>
                                    <BookingStatusBadge status={b.status} />
                                  </div>
                                ))}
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
          )
        )}
      </Card>
    </PageShell>
  );
}
