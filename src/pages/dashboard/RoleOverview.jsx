import React, { useState } from "react";
import { Link } from "react-router";
import {
  CalendarDays, Heart, RefreshCw, Wallet, Inbox, Users,
  ShieldCheck, ClipboardList, MessageSquareWarning, ArrowRight, MapPin,
  PlayCircle, Star,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getWorker } from "../../data/workers";
import { getCategory } from "../../data/categories";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import StatCard from "../../components/ui/StatCard";
import Stars from "../../components/ui/Stars";
import EmptyState from "../../components/ui/EmptyState";
import { ACTIVE_STATUSES, OPEN_STATUSES, BOOKING_STATUS_LABEL } from "../../components/BookingBits";

const STATUS_TONE = {
  pending: "amber", accepted: "blue", "on-the-way": "blue", "in-progress": "teal",
  completed: "green", cancelled: "gray", declined: "red",
};

function BookingRow({ booking, showCustomer }) {
  const { getWorker } = useApp();
  const worker = booking.workerId ? getWorker(booking.workerId) : null;
  const cat = getCategory(booking.categoryId);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gw-border/60 py-3 last:border-0">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-gw-text">{booking.id}</span>
          <Badge tone={STATUS_TONE[booking.status] || "gray"}>{booking.status}</Badge>
        </div>
        <div className="mt-1 text-sm text-gw-muted">
          {cat ? cat.name : booking.categoryId} · {booking.service}
          {showCustomer && ` · ${booking.customer}`}
          {worker && ` · ${worker.name}`}
        </div>
        <div className="mt-0.5 text-xs text-gw-muted">
          {booking.date} · {booking.timeSlot}
          {booking.payment && ` · ${booking.payment.method} (${booking.payment.status})`}
        </div>
      </div>
      <div className="text-sm font-semibold text-gw-text">₹{booking.price}</div>
    </div>
  );
}

function CustomerOverview() {
  const { bookings, favourites, subscriptions, locations, setBookingStatus, currentUser, myCustomerId } = useApp();
  const mine = bookings.filter((b) => b.customerId === myCustomerId);
  const active = mine.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const upcoming = mine.filter((b) => OPEN_STATUSES.includes(b.status));
  const activeSubs = subscriptions.filter((s) => s.customerId === myCustomerId && s.status === "active");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gw-text">Namaste, {currentUser.name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-gw-muted">
            {locations.length ? "Managing bookings across your saved locations." : "Welcome to GalliWork."}
          </p>
        </div>
        <Link to="/discover"><Button>Find workers <ArrowRight size={16} /></Button></Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Active bookings" value={active.length} icon={<CalendarDays size={18} className="text-gw-primary" />} />
        <StatCard label="Favourites" value={favourites.length} icon={<Heart size={18} className="text-gw-accent" />} />
        <StatCard label="Active subscriptions" value={activeSubs.length} icon={<RefreshCw size={18} className="text-gw-info" />} />
        <StatCard label="Saved locations" value={locations.length} icon={<MapPin size={18} className="text-gw-primary" />} />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gw-text">Your bookings</h2>
          <Link to="/customer/bookings" className="text-sm font-medium text-gw-primary">View all</Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState title="No bookings yet" message="Book a worker from Discover to see your bookings here." />
        ) : (
          mine.slice(0, 5).map((b) => <BookingRow key={b.id} booking={b} />)
        )}
      </Card>

      {upcoming.length > 0 && (
        <Card>
          <h2 className="mb-2 text-base font-semibold text-gw-text">Awaiting response</h2>
          {upcoming.map((b) => (
            <div key={b.id} className="flex items-center justify-between border-b border-gw-border/60 py-3 last:border-0">
              <div>
                <span className="font-semibold text-gw-text">{b.id}</span>
                <span className="ml-2 text-sm text-gw-muted">{b.service} · {b.date} {b.timeSlot}</span>
              </div>
              {b.status === "pending" && (
                <Button size="sm" variant="outline" onClick={() => setBookingStatus(b.id, "cancelled")}>Cancel</Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function WorkerOverview() {
  const { bookings, subscriptions, reviews, currentUser, setBookingStatus, getWorker, respondToReview, myWorkerId } = useApp();
  const [replyFor, setReplyFor] = useState(null);
  const [replyText, setReplyText] = useState("");
  const me = getWorker(myWorkerId);
  const myBookings = bookings.filter((b) => b.workerId === myWorkerId);
  const requests = myBookings.filter((b) => b.status === "pending");
  const activeJobs = myBookings.filter((b) => ["accepted", "on-the-way", "in-progress"].includes(b.status));
  const done = myBookings.filter((b) => b.status === "completed");
  const mySubs = subscriptions.filter((s) => s.workerId === myWorkerId && s.status === "active");
  const myReviews = reviews.filter((r) => r.workerId === myWorkerId && !r.hidden);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysJobs = activeJobs.filter((b) => b.date === todayStr);
  const accepted = myBookings.filter((b) => !["pending", "declined"].includes(b.status));
  const acceptanceRate = myBookings.length ? Math.round((accepted.length / myBookings.length) * 100) : 0;
  const monthEarnings = done
    .filter((b) => (b.date || "").startsWith(todayStr.slice(0, 7)))
    .reduce((s, b) => s + (b.price || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gw-text">{me ? me.name : currentUser.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-gw-muted">
            <Badge tone={me && me.availability === "online" ? "green" : me && me.availability === "busy" ? "amber" : "gray"}>
              {me ? me.availability : "offline"}
            </Badge>
            {me && <><Stars value={me.rating} size={13} /> {me.rating.toFixed(1)} ({me.reviewCount} reviews)</>}
          </div>
        </div>
        <Link to="/partner/availability"><Button variant="outline">Set availability</Button></Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending requests" value={requests.length} icon={<Inbox size={18} className="text-gw-accent" />} />
        <StatCard label="Today's jobs" value={todaysJobs.length} icon={<CalendarDays size={18} className="text-gw-info" />} />
        <StatCard label="This month" value={`₹${monthEarnings}`} icon={<Wallet size={18} className="text-gw-success" />} />
        <StatCard label="Acceptance rate" value={`${acceptanceRate}%`} icon={<Star size={18} className="text-gw-accent" />} />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gw-text">Incoming requests</h2>
          <Link to="/partner/requests" className="text-sm font-medium text-gw-primary">View all</Link>
        </div>
        {requests.length === 0 ? (
          <EmptyState title="No pending requests" message="New booking requests will appear here." />
        ) : (
          requests.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-gw-border/60 py-3 last:border-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gw-text">{b.id}</span>
                  <Badge tone="amber">{b.type}</Badge>
                </div>
                <div className="mt-1 text-sm text-gw-muted">
                  {b.customer} · {b.service} · {b.date} {b.timeSlot} · ₹{b.price}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => setBookingStatus(b.id, "accepted")}>Accept</Button>
                <Button size="sm" variant="outline" onClick={() => setBookingStatus(b.id, "declined")}>Decline</Button>
              </div>
            </div>
          ))
        )}
      </Card>

      <Card>
        <h2 className="mb-2 text-base font-semibold text-gw-text">Recent reviews</h2>
        {myReviews.length === 0 ? (
          <EmptyState title="No reviews yet" message="Reviews from completed jobs will appear here." />
        ) : (
          myReviews.slice(0, 5).map((r) => (
            <div key={r.id} className="border-b border-gw-border/60 py-3 last:border-0">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gw-text">{r.customer}</span>
                <Stars value={r.rating} size={13} />
              </div>
              <p className="mt-1 text-sm text-gw-muted">{r.text}</p>
              {r.response ? (
                <p className="mt-2 rounded-btn bg-gw-peach px-3 py-2 text-xs text-gw-muted">
                  <span className="font-semibold text-gw-primary">Your reply:</span> {r.response}
                </p>
              ) : replyFor === r.id ? (
                <div className="mt-2 flex gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a public reply…"
                    className="flex-1 rounded-btn border border-gw-border px-3 py-1.5 text-sm focus:border-gw-primary focus:outline-none"
                  />
                  <Button size="sm" onClick={() => { respondToReview(r.id, replyText.trim()); setReplyFor(null); setReplyText(""); }}>Post</Button>
                </div>
              ) : (
                <button onClick={() => setReplyFor(r.id)} className="mt-1.5 text-xs font-medium text-gw-primary hover:underline">
                  Reply to review
                </button>
              )}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

function AdminOverview() {
  const { workers, bookings, subscriptions, reports, reviews } = useApp();
  const pendingVerification = workers.filter((w) => !w.identityVerified && !w.verificationRejection);
  const activeBookings = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const activeSubs = subscriptions.filter((s) => s.status === "active");
  const completedBookings = bookings.filter((b) => b.status === "completed");
  const completionRate = bookings.length ? Math.round((completedBookings.length / bookings.length) * 100) : 0;
  const openReports = reports.filter((r) => r.status === "open" || !r.status);
  const customers = new Set([...bookings.map((b) => b.customerId), ...subscriptions.map((s) => s.customerId)]).size;
  const avgRating = workers.length
    ? (workers.reduce((s, w) => s + w.rating, 0) / workers.length).toFixed(1)
    : "—";
  const recentBookings = [...bookings].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 5);
  const recentReports = reports.slice(0, 4);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gw-text">Platform overview</h1>
        <p className="mt-1 text-sm text-gw-muted">GalliWork · zero-commission neighbourhood marketplace</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Customers" value={customers} icon={<Users size={18} className="text-gw-primary" />} />
        <StatCard label="Workers" value={`${workers.filter((w) => w.identityVerified).length}/${workers.length} verified`} icon={<ShieldCheck size={18} className="text-gw-accent" />} />
        <StatCard label="Bookings" value={`${bookings.length} · ${completionRate}% done`} icon={<ClipboardList size={18} className="text-gw-info" />} />
        <StatCard label="Open reports" value={openReports.length} icon={<MessageSquareWarning size={18} className="text-gw-danger" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gw-text">Verification queue</h2>
            <Link to="/admin/workers" className="text-sm font-medium text-gw-primary">Manage</Link>
          </div>
          {pendingVerification.length === 0 ? (
            <EmptyState title="All caught up" message="No workers are waiting for verification." />
          ) : (
            pendingVerification.slice(0, 5).map((w) => (
              <div key={w.id} className="flex items-center justify-between border-b border-gw-border/60 py-3 last:border-0">
                <div>
                  <div className="text-sm font-semibold text-gw-text">{w.name}</div>
                  <div className="text-xs text-gw-muted">{w.categories.join(", ")}</div>
                </div>
                <Badge tone="amber">unverified</Badge>
              </div>
            ))
          )}
        </Card>

        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gw-text">Recent reports</h2>
            <Link to="/admin/reports" className="text-sm font-medium text-gw-primary">Manage</Link>
          </div>
          {recentReports.length === 0 ? (
            <EmptyState title="No reports" message="Customer and worker complaints will appear here." />
          ) : (
            recentReports.map((r) => (
              <div key={r.id} className="border-b border-gw-border/60 py-3 last:border-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gw-text">{r.targetName || r.targetId}</span>
                  <Badge tone={r.status === "open" || !r.status ? "red" : "green"}>{r.status || "open"}</Badge>
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs text-gw-muted">{r.reason}</p>
              </div>
            ))
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gw-text">Recent bookings</h2>
          <Link to="/admin/bookings" className="text-sm font-medium text-gw-primary">All bookings</Link>
        </div>
        {recentBookings.length === 0 ? (
          <EmptyState title="No bookings" message="Bookings across the platform will appear here." />
        ) : (
          recentBookings.map((b) => (
            <div key={b.id} className="flex items-center justify-between border-b border-gw-border/60 py-2.5 text-sm last:border-0">
              <div>
                <span className="font-medium text-gw-text">{b.id}</span>
                <span className="ml-2 text-gw-muted">{b.service} · {b.customer}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-gw-muted">₹{b.price}</span>
                <Badge tone={STATUS_TONE[b.status] || "gray"}>{BOOKING_STATUS_LABEL[b.status] || b.status}</Badge>
              </div>
            </div>
          ))
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-semibold text-gw-text">Platform snapshot</h2>
        <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ["Total bookings", bookings.length],
            ["Completion rate", `${completionRate}%`],
            ["Active subscriptions", activeSubs.length],
            ["Total reviews", reviews.length],
            ["Average worker rating", `${avgRating}/5`],
            ["Verified workers", `${workers.filter((w) => w.identityVerified).length}/${workers.length}`],
            ["Customers", customers],
            ["Avg. acceptance rate", (() => {
              const decided = bookings.filter((b) => b.status !== "pending");
              const ok = bookings.filter((b) => !["pending", "declined"].includes(b.status));
              return bookings.length ? `${Math.round((ok.length / bookings.length) * 100)}%` : "—";
            })()],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b border-gw-border/60 py-2">
              <dt className="text-gw-muted">{k}</dt>
              <dd className="font-semibold text-gw-text">{v}</dd>
            </div>
          ))}
        </dl>
        <Link to="/admin/analytics" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gw-primary">
          View analytics <ArrowRight size={14} />
        </Link>
      </Card>
    </div>
  );
}

export default function RoleOverview({ role }) {
  if (role === "worker") return <WorkerOverview />;
  if (role === "admin") return <AdminOverview />;
  return <CustomerOverview />;
}
