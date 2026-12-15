import React from "react";
import { Link } from "react-router";
import {
  CalendarDays, Heart, RefreshCw, Wallet, Inbox, Users,
  ShieldCheck, ClipboardList, MessageSquareWarning, ArrowRight, MapPin,
  PlayCircle,
} from "lucide-react";
import { useApp, DEMO } from "../../store/AppContext";
import { getWorker } from "../../data/workers";
import { getCategory } from "../../data/categories";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import StatCard from "../../components/ui/StatCard";
import Stars from "../../components/ui/Stars";
import EmptyState from "../../components/ui/EmptyState";

const STATUS_TONE = {
  pending: "amber", accepted: "blue", "in-progress": "teal",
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
  const { bookings, favourites, subscriptions, locations, setBookingStatus, currentUser } = useApp();
  const mine = bookings.filter((b) => b.customerId === DEMO.customerId);
  const active = mine.filter((b) => ["pending", "accepted", "in-progress"].includes(b.status));
  const upcoming = mine.filter((b) => ["pending", "accepted"].includes(b.status));
  const activeSubs = subscriptions.filter((s) => s.customerId === DEMO.customerId && s.status === "active");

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
  const { bookings, subscriptions, reviews, currentUser, setBookingStatus, getWorker } = useApp();
  const me = getWorker(DEMO.workerId);
  const myBookings = bookings.filter((b) => b.workerId === DEMO.workerId);
  const requests = myBookings.filter((b) => b.status === "pending");
  const activeJobs = myBookings.filter((b) => ["accepted", "in-progress"].includes(b.status));
  const done = myBookings.filter((b) => b.status === "completed");
  const earnings = done.reduce((sum, b) => sum + (b.price || 0), 0);
  const mySubs = subscriptions.filter((s) => s.workerId === DEMO.workerId && s.status === "active");
  const myReviews = reviews.filter((r) => r.workerId === DEMO.workerId);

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
        <Link to="/worker/availability"><Button variant="outline">Set availability</Button></Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pending requests" value={requests.length} icon={<Inbox size={18} className="text-gw-accent" />} />
        <StatCard label="Active jobs" value={activeJobs.length} icon={<PlayCircle size={18} className="text-gw-info" />} />
        <StatCard label="Completed earnings" value={`₹${earnings}`} icon={<Wallet size={18} className="text-gw-success" />} />
        <StatCard label="Active subscriptions" value={mySubs.length} icon={<RefreshCw size={18} className="text-gw-info" />} />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gw-text">Incoming requests</h2>
          <Link to="/worker/requests" className="text-sm font-medium text-gw-primary">View all</Link>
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
          myReviews.slice(0, 3).map((r) => (
            <div key={r.id} className="border-b border-gw-border/60 py-3 last:border-0">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gw-text">{r.customer}</span>
                <Stars value={r.rating} size={13} />
              </div>
              <p className="mt-1 text-sm text-gw-muted">{r.text}</p>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

function AdminOverview() {
  const { workers, bookings, subscriptions, reports, reviews } = useApp();
  const pendingVerification = workers.filter((w) => !w.identityVerified);
  const activeBookings = bookings.filter((b) => ["pending", "accepted", "in-progress"].includes(b.status));
  const activeSubs = subscriptions.filter((s) => s.status === "active");
  const avgRating = workers.length
    ? (workers.reduce((s, w) => s + w.rating, 0) / workers.length).toFixed(1)
    : "—";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gw-text">Platform overview</h1>
        <p className="mt-1 text-sm text-gw-muted">GalliWork · zero-commission neighbourhood marketplace</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Workers" value={workers.length} icon={<Users size={18} className="text-gw-primary" />} />
        <StatCard label="Pending verifications" value={pendingVerification.length} icon={<ShieldCheck size={18} className="text-gw-accent" />} />
        <StatCard label="Active bookings" value={activeBookings.length} icon={<ClipboardList size={18} className="text-gw-info" />} />
        <StatCard label="Open reports" value={reports.length} icon={<MessageSquareWarning size={18} className="text-gw-danger" />} />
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
          <h2 className="mb-3 text-base font-semibold text-gw-text">Platform snapshot</h2>
          <dl className="space-y-2 text-sm">
            {[
              ["Total bookings", bookings.length],
              ["Active subscriptions", activeSubs.length],
              ["Total reviews", reviews.length],
              ["Average worker rating", `${avgRating}/5`],
              ["Verified workers", workers.filter((w) => w.identityVerified).length],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between border-b border-gw-border/60 py-2 last:border-0">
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
    </div>
  );
}

export default function RoleOverview({ role }) {
  if (role === "worker") return <WorkerOverview />;
  if (role === "admin") return <AdminOverview />;
  return <CustomerOverview />;
}
