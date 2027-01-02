import React, { useEffect, useMemo, useState } from "react";
import { Search, UserX, UserCheck, ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { adminApi } from "../../lib/api";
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
  const { workers, bookings, subscriptions, users, accountState, setAccountStatus, getWorker, apiUser } = useApp();
  const isApiAdmin = apiUser?.role === "admin";
  const [tab, setTab] = useState("customers");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [apiUsers, setApiUsers] = useState(null);
  const [apiError, setApiError] = useState(null);

  const loadApiUsers = async (q) => {
    setApiError(null);
    try {
      setApiUsers(await adminApi.users({ q: q || undefined, page_size: 100 }));
    } catch (e) {
      setApiError(e.message);
      setApiUsers([]);
    }
  };

  useEffect(() => {
    if (isApiAdmin) loadApiUsers("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApiAdmin]);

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

  // ---------- API (real) path ----------
  if (isApiAdmin) {
    const roleFilter = tab === "customers" ? "customer" : tab === "workers" ? "worker" : undefined;
    const shown = (apiUsers || []).filter((u) => !roleFilter || u.role === roleFilter);
    const q = query.trim().toLowerCase();
    const filtered = shown.filter((u) => !q || u.full_name.toLowerCase().includes(q) || u.phone.includes(q) || (u.email || "").toLowerCase().includes(q));
    const toggleActive = async (u) => {
      try { await adminApi.setUserActive(u.id, !u.is_active); await loadApiUsers(query); }
      catch (e) { setApiError(e.message); }
    };
    return (
      <PageShell>
        <PageHeader title="User management" subtitle="Real platform users. Suspend or restore accounts — all actions are enforced server-side." />
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs items={[{ key: "customers", label: "Customers" }, { key: "workers", label: "Workers" }, { key: "all", label: "All roles" }]} active={tab} onChange={setTab} />
          <div className="sm:w-72"><SearchInput value={query} onChange={(e) => { setQuery(e.target.value); loadApiUsers(e.target.value); }} placeholder="Search name, phone, email…" /></div>
        </div>
        {apiError && <p className="mt-4 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">{apiError}</p>}
        <Card className="mt-4 overflow-x-auto p-0">
          {apiUsers === null ? (
            <div className="p-6 text-sm text-gw-muted">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-6"><EmptyState title="No users found" /></div>
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-gw-border text-left text-xs uppercase tracking-wide text-gw-muted">
                  <th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verified</th><th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-gw-border/60 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gw-text">{u.full_name}</div>
                      <div className="text-xs text-gw-muted">{u.phone}{u.email ? ` · ${u.email}` : ""}</div>
                    </td>
                    <td className="px-4 py-3"><Badge tone={u.role === "admin" ? "primary" : "gray"}>{u.role}</Badge></td>
                    <td className="px-4 py-3 text-gw-muted">{u.is_verified ? "yes" : "no"}</td>
                    <td className="px-4 py-3"><Badge tone={u.is_active ? "green" : "red"}>{u.is_active ? "active" : "suspended"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== "admin" && (
                        <Button size="sm" variant={u.is_active ? "outline" : "primary"} onClick={() => toggleActive(u)}>
                          {u.is_active ? <><UserX size={14} /> Suspend</> : <><UserCheck size={14} /> Restore</>}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </PageShell>
    );
  }

  // ---------- demo path (unchanged) ----------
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
