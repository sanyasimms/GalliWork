import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  MapPin, Phone, Clock, ShieldCheck, BadgeCheck, Heart, Flag,
  CalendarDays, Zap, CheckCircle2, ShoppingCart, Check,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory, MICRO_TASK_CATEGORIES } from "../../data/categories";
import { LOCALITIES } from "../../data/localities";
import PageShell from "../../components/layout/PageShell";
import Avatar from "../../components/ui/Avatar";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Stars from "../../components/ui/Stars";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import EmptyState from "../../components/ui/EmptyState";
import { cx } from "../../components/ui/cx";

const TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00", "18:00-20:00"];

export function BookingModal({ worker, open, onClose, onBooked }) {
  const { addBooking, myCustomerId, currentUser, activeLocality, allPlaces, savedAddresses, activeAddress, getPlace } = useApp();
  const [step, setStep] = useState("form");
  const [booking, setBooking] = useState(null);
  const [form, setForm] = useState({
    service: worker.services[0] || "",
    type: MICRO_TASK_CATEGORIES.some((c) => worker.categories.includes(c)) ? "micro-task" : "scheduled",
    items: 1,
    description: "",
    date: "",
    timeSlot: TIME_SLOTS[1],
    pickup: "home",
    notes: "",
    location: activeAddress ? `addr:${activeAddress.id}` : activeLocality || "",
  });
  const [errors, setErrors] = useState({});

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const errs = {};
    if (!form.service) errs.service = "Select a service";
    if (form.type === "scheduled" && !form.date) errs.date = "Pick a date";
    if (form.type === "micro-task" && (!form.items || form.items < 1)) errs.items = "Enter at least 1 item";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const catId = worker.categories[0];
    const cat = getCategory(catId);
    const isMicro = form.type === "micro-task";
    const price = isMicro ? worker.rate * form.items : worker.rate;
    const b = addBooking({
      customer: currentUser.name,
      customerId: myCustomerId,
      workerId: worker.id,
      categoryId: catId,
      service: form.service,
      type: form.type,
      date: isMicro ? new Date().toISOString().slice(0, 10) : form.date,
      timeSlot: form.timeSlot,
      price,
      microTask: isMicro ? { items: form.items, notes: form.notes, pickup: form.pickup } : null,
      scheduled: isMicro ? null : { description: form.description },
      notes: form.notes || null,
      payment: { method: "UPI", status: "unpaid", amount: 0 },
      location: worker.location,
      serviceAddress: (() => {
        if (form.location?.startsWith("addr:")) {
          const a = savedAddresses.find((x) => x.id === form.location.slice(5));
          return a ? `${a.label} — ${[a.flat, a.building, a.street, a.locality, a.city].filter(Boolean).join(", ")}` : null;
        }
        const p = getPlace(form.location);
        return p ? p.name : null;
      })(),
    });
    setBooking(b);
    setStep("done");
    onBooked && onBooked(b);
  };

  const close = () => {
    setStep("form");
    setErrors({});
    onClose();
  };

  return (
    <Modal open={open} onClose={close} title={step === "done" ? "Booking request sent" : `Book ${worker.name}`} className="max-w-xl">
      {step === "done" ? (
        <div className="py-4 text-center">
          <CheckCircle2 size={48} className="mx-auto text-gw-success" />
          <p className="mt-3 text-gw-text">
            <span className="font-semibold">{booking.id}</span> · {booking.service}
          </p>
          <p className="mt-2 text-sm text-gw-muted">
            Estimated charge ₹{booking.price}. The worker will confirm shortly — you'll get a notification.
            Pay directly via UPI or cash; GalliWork never holds your money.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link to="/customer/bookings" onClick={close}><Button>View bookings</Button></Link>
            <Button variant="outline" onClick={close}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gw-muted">Booking type</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "micro-task", label: "Instant micro-task", desc: "Small job, quick turnaround", icon: Zap },
                { id: "scheduled", label: "Scheduled visit", desc: "Pick a date & time slot", icon: CalendarDays },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => set("type", t.id)}
                  className={cx(
                    "rounded-btn border p-3 text-left transition-colors",
                    form.type === t.id ? "border-gw-primary bg-gw-peach" : "border-gw-border hover:border-gw-primary/50"
                  )}
                >
                  <t.icon size={16} className={form.type === t.id ? "text-gw-primary" : "text-gw-muted"} />
                  <div className="mt-1 text-sm font-semibold text-gw-text">{t.label}</div>
                  <div className="text-xs text-gw-muted">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <Field label="Service" required error={errors.service}>
            <Select value={form.service} onChange={(e) => set("service", e.target.value)}>
              {worker.services.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>

          <Field label="Service location">
            <Select value={form.location} onChange={(e) => set("location", e.target.value)}>
              {savedAddresses.length > 0 && (
                <optgroup label="My addresses">
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={`addr:${a.id}`}>{a.label} — {[a.flat, a.locality, a.city].filter(Boolean).join(", ")}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Areas">
                {allPlaces.map((l) => <option key={l.id} value={l.id}>{l.name}{l.type === "custom" ? " · my pin" : ""}</option>)}
              </optgroup>
            </Select>
          </Field>
          {!activeAddress && savedAddresses.length === 0 && (
            <p className="-mt-2 text-xs text-gw-muted">
              Tip: set your address from the location button at the top of the page for accurate worker matching.
            </p>
          )}

          {form.type === "micro-task" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Number of items" required error={errors.items}>
                <Input type="number" min="1" value={form.items} onChange={(e) => set("items", Number(e.target.value))} />
              </Field>
              <Field label="Pickup preference">
                <Select value={form.pickup} onChange={(e) => set("pickup", e.target.value)}>
                  <option value="home">Pickup from my location</option>
                  <option value="worker-comes">Worker comes to me</option>
                  <option value="drop-off">I will drop off</option>
                </Select>
              </Field>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Preferred date" required error={errors.date}>
                <Input type="date" value={form.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => set("date", e.target.value)} />
              </Field>
              <Field label="Time slot">
                <Select value={form.timeSlot} onChange={(e) => set("timeSlot", e.target.value)}>
                  {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
            </div>
          )}

          {form.type === "scheduled" && (
            <Field label="Describe the work">
              <Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. Bathroom tap is leaking; two switches not working…" />
            </Field>
          )}

          <Field label="Notes for the worker">
            <Input value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Gate instructions, items count, etc." />
          </Field>

          <div className="rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
            Estimated charge: <span className="font-semibold text-gw-text">₹{form.type === "micro-task" ? worker.rate * (form.items || 0) : worker.rate}</span>{" "}
            ({worker.rateUnit}). This is an estimate — final charges are confirmed by the worker after assessing the job.
            Payment is made directly to the worker via UPI or cash.
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button onClick={submit}>Send booking request</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function WorkerProfile() {
  const { id } = useParams();
  const {
    getWorker, reviews, workerVouches, isFavourite, toggleFavourite,
    addReport, currentUser, cart, addToCart,
  } = useApp();
  const worker = getWorker(id);
  const [bookOpen, setBookOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [vouched, setVouched] = useState(false);

  const workerReviews = useMemo(
    () => reviews.filter((r) => r.workerId === id).sort((a, b) => new Date(b.date) - new Date(a.date)),
    [reviews, id]
  );

  if (!worker) {
    return (
      <PageShell>
        <EmptyState title="Worker not found" message="This worker profile does not exist or has been removed." />
      </PageShell>
    );
  }

  const locality = LOCALITIES.find((l) => l.id === worker.location);
  const fav = isFavourite(worker.id);
  const vouches = workerVouches(worker.id) + (vouched ? 1 : 0);

  const submitReport = () => {
    if (!reportReason.trim()) return;
    addReport({
      reporter: currentUser.name,
      reporterRole: "customer",
      targetType: "worker",
      targetId: worker.id,
      targetName: worker.name,
      reason: reportReason.trim(),
      status: "open",
    });
    setReportOpen(false);
    setReportReason("");
  };

  return (
    <PageShell>
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={worker.name} size={64} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold text-gw-text">{worker.name}</h1>
                    {worker.identityVerified && (
                      <Badge tone="teal"><BadgeCheck size={12} /> ID verified</Badge>
                    )}
                    {worker.verified && <Badge tone="blue">Profile verified</Badge>}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-gw-muted">
                    <Stars value={worker.rating} size={14} />
                    <span>{worker.rating.toFixed(1)} · {worker.reviewCount} reviews · {vouches} neighbour vouches</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-sm text-gw-muted">
                    <MapPin size={14} />
                    {locality ? `${locality.name} · ` : ""}{worker.distanceKm.toFixed(1)} km away
                  </div>
                </div>
              </div>
              <Badge tone={worker.availability === "online" ? "green" : worker.availability === "busy" ? "amber" : "gray"}>
                {worker.availability === "online" ? "Online now" : worker.availability === "busy" ? "Busy" : "Offline"}
              </Badge>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {worker.tags.map((t) => <Badge key={t} tone="gray">{t}</Badge>)}
            </div>

            <p className="mt-4 text-sm text-gw-muted">{worker.about}</p>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2 text-gw-muted">
                <Clock size={15} /> {worker.hours.start} – {worker.hours.end}
              </div>
              <div className="flex items-center gap-2 text-gw-muted">
                <MapPin size={15} /> Serves up to {worker.radiusKm} km
              </div>
              <div className="flex items-center gap-2 text-gw-muted">
                <Phone size={15} /> {worker.phone}
              </div>
            </div>

            {(worker.pin?.landmark || worker.shop) && (
              <div className="mt-4 rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
                {worker.pin?.available && <Badge tone="green" className="mr-2">Pin shared</Badge>}
                {worker.shop ? `${worker.shop.name} — ` : ""}
                {worker.pin?.landmark || worker.shop?.landmark}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => setBookOpen(true)} disabled={worker.availability === "offline"}>
                Book now
              </Button>
              <Button
                variant={fav ? "secondary" : "outline"}
                onClick={() => toggleFavourite(worker.id)}
              >
                <Heart size={16} className={fav ? "fill-gw-accent text-gw-accent" : ""} />
                {fav ? "Saved" : "Save"}
              </Button>
              <Button variant="ghost" onClick={() => setVouched(true)} disabled={vouched}>
                Vouch for {worker.name.split(" ")[0]}
              </Button>
              <Button variant="ghost" className="text-gw-danger" onClick={() => setReportOpen(true)}>
                <Flag size={15} /> Report
              </Button>
            </div>
            {worker.availability === "offline" && (
              <p className="mt-2 text-xs text-gw-muted">This worker is offline — you can still send a booking request for later.</p>
            )}
          </Card>

          {/* Services */}
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Services & rates</h2>
            <div className="mt-3 divide-y divide-gw-border/60">
              {worker.services.map((s) => {
                const inCart = cart.some((x) => x.workerId === worker.id && x.service === s);
                return (
                  <div key={s} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="text-gw-text">{s}</span>
                    <span className="flex items-center gap-3">
                      <span className="font-semibold text-gw-text">
                        ₹{worker.rate} <span className="font-normal text-gw-muted">{worker.rateUnit}</span>
                      </span>
                      <button
                        onClick={() => addToCart({ workerId: worker.id, service: s, categoryId: worker.categories[0] })}
                        title={inCart ? "In cart — tap to add another" : "Add to cart"}
                        aria-label={`Add ${s} to cart`}
                        className={cx(
                          "rounded-btn border p-1.5 transition-colors",
                          inCart ? "border-gw-navy bg-gw-navy text-gw-cream" : "border-gw-border text-gw-navy hover:border-gw-navy hover:bg-gw-navy hover:text-gw-cream"
                        )}
                      >
                        {inCart ? <Check size={14} /> : <ShoppingCart size={14} />}
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-gw-muted">Rates are estimates. Final charges depend on job scope and are agreed with the worker.</p>
          </Card>

          {/* Reviews */}
          <Card>
            <h2 className="text-base font-semibold text-gw-text">Reviews ({workerReviews.length})</h2>
            {workerReviews.length === 0 ? (
              <div className="mt-3"><EmptyState title="No reviews yet" message="Be the first to review after a completed booking." /></div>
            ) : (
              <div className="mt-3 space-y-4">
                {workerReviews.map((r) => (
                  <div key={r.id} className="border-b border-gw-border/60 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-gw-text">{r.customer}</span>
                      <span className="text-xs text-gw-muted">{r.date}</span>
                    </div>
                    <div className="mt-1"><Stars value={r.rating} size={13} /></div>
                    <p className="mt-1 text-sm text-gw-muted">{r.text}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Categories</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {worker.categories.map((c) => {
                const cat = getCategory(c);
                return cat ? <Badge key={c} tone="primary">{cat.name}</Badge> : null;
              })}
            </div>
            <h3 className="mt-4 text-sm font-semibold text-gw-text">Working hours</h3>
            <p className="mt-1 text-sm text-gw-muted">{worker.hours.start} – {worker.hours.end} · up to {worker.radiusKm} km</p>
            <h3 className="mt-4 text-sm font-semibold text-gw-text">Joined</h3>
            <p className="mt-1 text-sm text-gw-muted">{worker.joined}</p>
          </Card>

          <Card className="bg-gw-peach/60">
            <div className="flex items-start gap-2">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-gw-primary" />
              <div className="text-xs text-gw-muted">
                <span className="font-semibold text-gw-text">Zero commission.</span> You pay {worker.name.split(" ")[0]} directly via UPI or cash.
                GalliWork records the payment but never holds your money. Identity documents stay private — only verification status is shown.
              </div>
            </div>
          </Card>
        </div>
      </div>

      <BookingModal worker={worker} open={bookOpen} onClose={() => setBookOpen(false)} />

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report this worker">
        <Field label="Reason" required>
          <Textarea rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Describe the issue (e.g. no-show, rude behaviour, suspicious profile)…" />
        </Field>
        <p className="mt-2 text-xs text-gw-muted">Reports are reviewed by the GalliWork admin team. False reports may affect your account standing.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={submitReport} disabled={!reportReason.trim()}>Submit report</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
