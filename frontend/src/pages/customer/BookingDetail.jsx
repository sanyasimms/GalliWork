import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { Send, MapPin, Star } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { reviewsApi } from "../../lib/api";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Stars from "../../components/ui/Stars";
import Field from "../../components/ui/Field";
import Textarea from "../../components/ui/Textarea";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, formatDateTime, NEXT_STATUS, NEXT_LABEL, OPEN_STATUSES } from "../../components/BookingBits";
import { cx } from "../../components/ui/cx";

export default function BookingDetail() {
  const { id } = useParams();
  const {
    getBooking, getWorker, chatMessages, sendChatMessage, setBookingStatus,
    recordPayment, addReview, currentUser, getPlace,
    apiBookings, chatState, loadChatMessages, sendApiChatMessage, markChatRead, apiUser,
  } = useApp();
  const booking = getBooking(id) || apiBookings.find((b) => b.id === id) || null;
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewSent, setReviewSent] = useState(false);
  const [reviewError, setReviewError] = useState(null);
  const [reviewBusy, setReviewBusy] = useState(false);

  const worker = booking ? (booking._api ? { name: booking.workerName } : getWorker(booking.workerId)) : null;
  const cat = booking && !booking._api ? getCategory(booking.categoryId) : null;
  const chat = useMemo(
    () => booking?._api ? (chatState.messages[id] || []) : chatMessages.filter((m) => m.bookingId === id),
    [chatMessages, id, booking, chatState.messages]
  );
  React.useEffect(() => {
    if (booking?._api) { loadChatMessages(id); markChatRead(id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, booking?._api]);

  if (!booking) {
    return (
      <PageShell>
        <EmptyState title="Booking not found" message="This booking does not exist." />
      </PageShell>
    );
  }

  const isCustomer = booking._api ? booking.customerId === apiUser?.id : (booking.customerId === currentUser.id || currentUser.id === "c1");
  const locality = booking.location ? getPlace(booking.location) : null;
  const alreadyReviewed = false; // reviews are append-only in mock data

  const send = async () => {
    if (!message.trim()) return;
    if (booking._api && ["completed", "cancelled", "declined"].includes(booking.status)) return; // terminal = read-only
    if (booking._api) { try { await sendApiChatMessage(id, message.trim()); } catch { /* surfaced via empty thread */ } }
    else sendChatMessage(id, message.trim(), isCustomer ? "customer" : "worker");
    setMessage("");
  };

  const submitReview = async () => {
    if (booking._api) {
      setReviewBusy(true); setReviewError(null);
      try {
        await reviewsApi.create({ booking_id: booking.id, rating, comment: reviewText.trim() || null });
        setReviewSent(true);
      } catch (e) { setReviewError(e.message); }
      finally { setReviewBusy(false); }
      return;
    }
    addReview({
      workerId: booking.workerId,
      customer: booking.customer,
      rating,
      text: reviewText.trim() || "Completed booking.",
      date: new Date().toISOString().slice(0, 10),
      category: cat ? cat.name : booking.categoryId,
      bookingId: booking.id,
    });
    setReviewSent(true);
  };

  const paymentActions = ["accepted", "on-the-way", "in-progress", "completed"].includes(booking.status) && booking.payment?.status !== "paid";

  return (
    <PageShell>
      <PageHeader
        title={`Booking ${booking.id}`}
        subtitle={`${cat ? cat.name : ""} · ${booking.service}`}
        actions={<BookingStatusBadge status={booking.status} />}
      />

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Details */}
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Job details</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {[
                ["Worker", worker ? worker.name : booking.workerId],
                ["Customer", booking.customer],
                ["Type", booking.type === "micro-task" ? "Instant micro-task" : booking.type === "emergency" ? "Emergency" : "Scheduled visit"],
                ["Date", booking.date],
                ["Time slot", booking.timeSlot],
                ["Estimated price", `₹${booking.price}`],
                ...(booking.orderId ? [["Order", booking.orderId]] : []),
                ["Payment", `${booking.payment?.method || "—"} · ${booking.payment?.status || "unpaid"}`],
                ["Created", formatDateTime(booking.createdAt)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 border-b border-gw-border/50 py-1.5">
                  <dt className="text-gw-muted">{k}</dt>
                  <dd className="text-right font-medium text-gw-text">{v}</dd>
                </div>
              ))}
            </dl>
            {booking.serviceAddress && (
              <div className="mt-3 flex items-start gap-1.5 text-sm text-gw-muted">
                <MapPin size={14} className="mt-0.5 shrink-0" /> Service address: {booking.serviceAddress}
              </div>
            )}
            {locality && (
              <div className="mt-1 flex items-center gap-1.5 text-sm text-gw-muted">
                <MapPin size={14} /> Service area: {locality.name} ({locality.type})
              </div>
            )}
            {booking.microTask && (
              <div className="mt-3 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
                <span className="font-semibold text-gw-text">Micro-task:</span> {booking.microTask.items} item(s)
                {booking.microTask.pickup && ` · ${booking.microTask.pickup}`}
                {booking.microTask.notes && ` — ${booking.microTask.notes}`}
              </div>
            )}
            {booking.scheduled?.description && (
              <div className="mt-3 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
                <span className="font-semibold text-gw-text">Work description:</span> {booking.scheduled.description}
              </div>
            )}
            {booking.notes && (
              <p className="mt-3 text-sm text-gw-muted"><span className="font-semibold text-gw-text">Notes:</span> {booking.notes}</p>
            )}
          </Card>

          {/* Actions */}
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Actions</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {NEXT_STATUS[booking.status] && (
                <Button onClick={() => setBookingStatus(booking.id, NEXT_STATUS[booking.status])}>
                  {NEXT_LABEL[booking.status]}
                </Button>
              )}
              {OPEN_STATUSES.includes(booking.status) && (
                <Button variant="outline" onClick={() => setBookingStatus(booking.id, "cancelled")}>Cancel booking</Button>
              )}
              {paymentActions && (
                <>
                  <Button onClick={() => recordPayment(booking.id, "UPI")}>Record UPI payment</Button>
                  <Button variant="outline" onClick={() => recordPayment(booking.id, "Cash")}>Record cash payment</Button>
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-gw-muted">
              Payments are made directly to the worker. GalliWork only records the payment status — it never holds funds.
            </p>
          </Card>

          {/* Chat */}
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Chat with {worker ? worker.name.split(" ")[0] : "worker"}</h2>
            <p className="mt-1 text-xs text-gw-muted">Booking-linked conversation. Location sharing requires both parties' consent and stops when the job ends.</p>
            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto rounded-btn bg-slate-50 p-3">
              {chat.length === 0 && (
                <p className="py-6 text-center text-sm text-gw-muted">No messages yet. Say hello!</p>
              )}
              {chat.map((m) => {
                const mine = (isCustomer && m.from === "customer") || (!isCustomer && m.from === "worker");
                return (
                  <div key={m.id} className={cx("flex", mine ? "justify-end" : "justify-start")}>
                    <div className={cx("max-w-[75%] rounded-xl px-3 py-2 text-sm", mine ? "bg-gw-primary text-white" : "bg-white text-gw-text shadow-sm")}>
                      {m.text}
                      <div className={cx("mt-1 text-[10px]", mine ? "text-white/80" : "text-gw-muted")}>
                        {formatDateTime(m.time)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Type a message…"
                className="flex-1 rounded-btn border border-gw-border px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
              />
              <Button onClick={send} disabled={!message.trim()} aria-label="Send message"><Send size={16} /></Button>
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {worker && (
            <Card>
              <h3 className="text-sm font-semibold text-gw-text">Worker</h3>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gw-peach font-bold text-gw-primary">
                  {worker.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div>
                  <Link to={`/workers/${worker.id}`} className="text-sm font-semibold text-gw-text hover:text-gw-primary">{worker.name}</Link>
                  <div className="flex items-center gap-1 text-xs text-gw-muted">
                    <Stars value={worker.rating} size={11} /> {worker.rating.toFixed(1)}
                  </div>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-xs text-gw-muted">
                <div className="flex items-center gap-1"><MapPin size={12} /> {worker.distanceKm.toFixed(1)} km away</div>
                <div className="flex items-center gap-1"><Star size={12} /> {worker.availability}</div>
              </div>
            </Card>
          )}

          {booking.status === "completed" && !reviewSent && (
            <Card>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-gw-text"><Star size={15} className="text-gw-accent" /> Leave a review</h3>
              <div className="mt-3 flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button key={i} onClick={() => setRating(i)} aria-label={`${i} stars`}>
                    <Star size={22} className={i <= rating ? "fill-gw-accent text-gw-accent" : "text-slate-300"} />
                  </button>
                ))}
              </div>
              <Textarea
                className="mt-3"
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="How was the service?"
              />
              {reviewError && <p className="mt-2 text-sm text-gw-danger">{reviewError}</p>}
              <Button className="mt-3 w-full" onClick={submitReview} disabled={reviewBusy}>{reviewBusy ? "Submitting…" : "Submit review"}</Button>
            </Card>
          )}
          {reviewSent && (
            <Card><p className="text-sm text-gw-success">Thanks! Your review was submitted.</p></Card>
          )}
        </div>
      </div>
    </PageShell>
  );
}
