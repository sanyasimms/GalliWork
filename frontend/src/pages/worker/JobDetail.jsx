import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router";
import { Send, MapPin, ArrowLeft, MessageSquare } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { bookingsApi } from "../../lib/api";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import { BookingStatusBadge, formatDateTime, NEXT_STATUS, NEXT_LABEL, OPEN_STATUSES } from "../../components/BookingBits";
import { cx } from "../../components/ui/cx";

// Worker-scoped booking detail — only the assigned worker can open it.
export default function JobDetail() {
  const { id } = useParams();
  const {
    getBooking, chatMessages, sendChatMessage, setBookingStatus,
    recordPayment, myWorkerId, currentUser, getPlace,
    isApiWorker, workerBookings, refreshWorker,
    chatState, convoForBooking, loadChatMessages, sendApiChatMessage, markChatRead, apiUser,
  } = useApp();
  const booking = getBooking(id);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState(null);

  // API worker path — booking lives in workerBookings (real backend data).
  const apiBooking = isApiWorker ? (workerBookings || []).find((b) => b.id === id || b.bookingNumber === id) : null;
  const convo = isApiWorker ? convoForBooking(apiBooking?.id) : null;
  const apiChat = isApiWorker ? (chatState.messages[apiBooking?.id] || []) : [];
  const chatTerminal = isApiWorker && convo ? !convo.can_send : false;

  useEffect(() => {
    if (isApiWorker && apiBooking) {
      loadChatMessages(apiBooking.id).catch(() => {});
      markChatRead(apiBooking.id).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApiWorker, apiBooking?.id]);

  const apiTransition = async (action) => {
    if (!apiBooking) return;
    setBusy(true); setApiError(null);
    try {
      if (action === "payment") await bookingsApi.payment(apiBooking.id);
      else await bookingsApi[action](apiBooking.id);
      await refreshWorker();
    } catch (e) { setApiError(e.message); }
    finally { setBusy(false); }
  };

  const apiSend = async () => {
    if (!message.trim() || !apiBooking) return;
    setBusy(true); setApiError(null);
    try { await sendApiChatMessage(apiBooking.id, message.trim()); setMessage(""); }
    catch (e) { setApiError(e.message); }
    finally { setBusy(false); }
  };

  const chat = useMemo(
    () => chatMessages.filter((m) => m.bookingId === id),
    [chatMessages, id]
  );

  if (isApiWorker) {
    if (!apiBooking) {
      return <PageShell><EmptyState title="Job not found" message="This booking isn't assigned to you." /></PageShell>;
    }
    const status = apiBooking.status;
    const canAct = ["pending", "accepted"].includes(status);
    return (
      <PageShell>
        <PageHeader
          title={`Job ${apiBooking.bookingNumber || apiBooking.id}`}
          subtitle={apiBooking.service}
          actions={<BookingStatusBadge status={status} />}
        />
        <Link to="/partner/jobs" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gw-muted hover:text-gw-navy">
          <ArrowLeft size={15} /> Back to jobs
        </Link>
        {apiError && <p className="mt-3 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">{apiError}</p>}
        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <h2 className="text-base font-semibold text-gw-text">Job details</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {[
                  ["Customer", apiBooking.customer],
                  ["Type", apiBooking.type === "scheduled" ? "Scheduled" : "Instant"],
                  ["Date", apiBooking.date],
                  ["Time", apiBooking.timeSlot || "—"],
                  ["Amount", `₹${apiBooking.total}`],
                  ["Payment", `${apiBooking.payment?.method || "—"} · ${apiBooking.payment?.status || "unpaid"}`],
                  ["Created", formatDateTime(apiBooking.createdAt)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 border-b border-gw-border/50 py-1.5">
                    <dt className="text-gw-muted">{k}</dt>
                    <dd className="text-right font-medium text-gw-text">{v}</dd>
                  </div>
                ))}
              </dl>
              {apiBooking.serviceAddress && (
                <div className="mt-3 flex items-start gap-1.5 text-sm text-gw-muted">
                  <MapPin size={14} className="mt-0.5 shrink-0" /> Address: {apiBooking.serviceAddress}
                </div>
              )}
              {apiBooking.instructions && (
                <p className="mt-3 text-sm text-gw-muted"><span className="font-semibold text-gw-text">Notes:</span> {apiBooking.instructions}</p>
              )}
              {(apiBooking.items || []).length > 0 && (
                <div className="mt-3 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
                  {apiBooking.items.map((i, idx) => (
                    <div key={idx}>{i.qty}× {i.service} — ₹{i.lineTotal}</div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-gw-text">Update job</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {status === "pending" && (
                  <>
                    <Button disabled={busy} onClick={() => apiTransition("accept")}>Accept booking</Button>
                    <Button variant="outline" disabled={busy} onClick={() => apiTransition("reject")}>Decline</Button>
                  </>
                )}
                {status === "accepted" && (
                  <Button disabled={busy} onClick={() => apiTransition("complete")}>Mark completed</Button>
                )}
                {["pending", "accepted"].includes(status) && (
                  <Button variant="outline" disabled={busy} onClick={() => apiTransition("cancel")}>Cancel job</Button>
                )}
                {["accepted", "completed"].includes(status) && apiBooking.payment?.status !== "paid" && (
                  <Button disabled={busy} onClick={() => apiTransition("payment")}>Payment received</Button>
                )}
              </div>
              <p className="mt-2 text-xs text-gw-muted">
                You record payments received directly from the customer — GalliWork never holds funds.
              </p>
            </Card>

            <Card>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
                <MessageSquare size={16} className="text-gw-sage" /> Chat with {apiBooking.customer}
              </h2>
              <p className="mt-1 text-xs text-gw-muted">
                {chatTerminal ? "This booking is closed — chat is read-only." : "Booking-linked conversation."}
              </p>
              <div className="mt-4 max-h-72 space-y-3 overflow-y-auto rounded-btn bg-slate-50 p-3">
                {apiChat.length === 0 && <p className="py-6 text-center text-sm text-gw-muted">No messages yet.</p>}
                {apiChat.map((m) => {
                  const mine = m.senderId === apiUser?.id;
                  return (
                    <div key={m.id} className={cx("flex", mine ? "justify-end" : "justify-start")}>
                      <div className={cx("max-w-[75%] rounded-xl px-3 py-2 text-sm", mine ? "bg-gw-primary text-white" : "bg-white text-gw-text shadow-sm")}>
                        {m.text}
                        <div className={cx("mt-1 text-[10px]", mine ? "text-white/80" : "text-gw-muted")}>{formatDateTime(m.createdAt)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {!chatTerminal && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && apiSend()}
                    placeholder="Type a message…"
                    className="flex-1 rounded-btn border border-gw-border px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
                  />
                  <Button onClick={apiSend} disabled={busy || !message.trim()} aria-label="Send message"><Send size={16} /></Button>
                </div>
              )}
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <h3 className="text-sm font-semibold text-gw-text">Customer</h3>
              <div className="mt-2">
                <div className="text-sm font-semibold text-gw-navy">{apiBooking.customer}</div>
                <Badge tone={["pending", "accepted"].includes(status) ? "amber" : "green"}>{status}</Badge>
              </div>
            </Card>
          </div>
        </div>
      </PageShell>
    );
  }

  if (!booking || booking.workerId !== myWorkerId) {
    return (
      <PageShell>
        <EmptyState title="Job not found" message="This booking isn't assigned to you." />
      </PageShell>
    );
  }

  const cat = getCategory(booking.categoryId);
  const locality = booking.location ? getPlace(booking.location) : null;

  const send = () => {
    if (!message.trim()) return;
    sendChatMessage(id, message.trim(), "worker");
    setMessage("");
  };

  return (
    <PageShell>
      <PageHeader
        title={`Job ${booking.id}`}
        subtitle={`${cat ? cat.name : ""} · ${booking.service}`}
        actions={<BookingStatusBadge status={booking.status} />}
      />
      <Link to="/partner/jobs" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gw-muted hover:text-gw-navy">
        <ArrowLeft size={15} /> Back to jobs
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Job details</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {[
                ["Customer", booking.customer],
                ["Type", booking.type === "micro-task" ? "Instant micro-task" : booking.type === "emergency" ? "Emergency" : "Scheduled visit"],
                ["Date", booking.date],
                ["Time slot", booking.timeSlot],
                ["Price", `₹${booking.price}`],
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
                <MapPin size={14} className="mt-0.5 shrink-0" /> Address: {booking.serviceAddress}
              </div>
            )}
            {locality && (
              <div className="mt-1 flex items-center gap-1.5 text-sm text-gw-muted">
                <MapPin size={14} /> Area: {locality.name}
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

          <Card>
            <h2 className="text-base font-semibold text-gw-text">Update job</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {NEXT_STATUS[booking.status] && (
                <Button onClick={() => setBookingStatus(booking.id, NEXT_STATUS[booking.status])}>
                  {NEXT_LABEL[booking.status]}
                </Button>
              )}
              {["pending", "accepted", "on-the-way"].includes(booking.status) && (
                <Button variant="outline" onClick={() => setBookingStatus(booking.id, "cancelled")}>Cancel job</Button>
              )}
              {["accepted", "on-the-way", "in-progress", "completed"].includes(booking.status) && booking.payment?.status !== "paid" && (
                <>
                  <Button onClick={() => recordPayment(booking.id, "UPI")}>Received UPI</Button>
                  <Button variant="outline" onClick={() => recordPayment(booking.id, "Cash")}>Received cash</Button>
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-gw-muted">
              You record payments received directly from the customer — GalliWork never holds funds.
            </p>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
              <MessageSquare size={16} className="text-gw-sage" /> Chat with {booking.customer}
            </h2>
            <p className="mt-1 text-xs text-gw-muted">Booking-linked conversation. Location sharing requires both parties' consent.</p>
            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto rounded-btn bg-slate-50 p-3">
              {chat.length === 0 && <p className="py-6 text-center text-sm text-gw-muted">No messages yet.</p>}
              {chat.map((m) => {
                const mine = m.from === "worker";
                return (
                  <div key={m.id} className={cx("flex", mine ? "justify-end" : "justify-start")}>
                    <div className={cx("max-w-[75%] rounded-xl px-3 py-2 text-sm", mine ? "bg-gw-primary text-white" : "bg-white text-gw-text shadow-sm")}>
                      {m.text}
                      <div className={cx("mt-1 text-[10px]", mine ? "text-white/80" : "text-gw-muted")}>{formatDateTime(m.time)}</div>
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

        <div className="space-y-6">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Customer</h3>
            <div className="mt-2">
              <div className="text-sm font-semibold text-gw-navy">{booking.customer}</div>
              <Badge tone={OPEN_STATUSES.includes(booking.status) ? "amber" : "green"}>{booking.status}</Badge>
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
