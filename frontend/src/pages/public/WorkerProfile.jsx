import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import {
  MapPin, Phone, Clock, ShieldCheck, BadgeCheck, Heart, Flag,
  CalendarDays, Zap, CheckCircle2, ShoppingCart, Check,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory, MICRO_TASK_CATEGORIES } from "../../data/categories";
import { fetchPublicWorker, categorySlugByName, workerServiceIdFor } from "../../lib/workers";
import { reviewsApi } from "../../lib/api";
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
import AddressPicker from "../../components/address/AddressPicker";
import { cx } from "../../components/ui/cx";

const TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00", "18:00-20:00"];

const defaultForm = (worker, activeAddress, activeLocality) => ({
  type: MICRO_TASK_CATEGORIES.some((c) => worker.categories.includes(c)) ? "micro-task" : "scheduled",
  selected: [],
  qty: {},
  details: {},
  description: "",
  date: "",
  timeSlot: "",
  pickup: "home",
  notes: "",
  location: activeAddress ? `addr:${activeAddress.id}` : activeLocality || "",
});

const ERR_LABELS = {
  services: "Select at least one service",
  location: "Choose a service address",
  date: "Choose a preferred date",
  timeSlot: "Select a valid time slot",
  description: "Describe the work",
};
const ERR_ORDER = ["services", "location", "date", "timeSlot", "description"];

export function BookingModal({ worker, open, onClose, onBooked, initial, cartKey }) {
  const { activeLocality, savedAddresses, activeAddress, getPlace, addToCart, updateCartItem } = useApp();
  const [step, setStep] = useState("form");
  const [form, setForm] = useState(() => defaultForm(worker, activeAddress, activeLocality));
  const [errors, setErrors] = useState({});
  const fieldRefs = {
    services: React.useRef(null),
    location: React.useRef(null),
    date: React.useRef(null),
    description: React.useRef(null),
  };

  // Re-seed the form each time the modal opens — supports editing a cart item.
  useEffect(() => {
    if (!open) return;
    setStep("form");
    setErrors({});
    const base = defaultForm(worker, activeAddress, activeLocality);
    if (initial?.service) {
      setForm({
        ...base,
        type: initial.bookingType || base.type,
        selected: [initial.service],
        qty: { [initial.service]: initial.items ?? initial.qty ?? 1 },
        details: initial.details ? { [initial.service]: initial.details } : {},
        description: initial.description || "",
        date: initial.date || "",
        timeSlot: initial.timeSlot || "",
        pickup: initial.pickup || "home",
        notes: initial.notes || "",
        location: initial.location || base.location,
      });
    } else {
      setForm(base);
    }
  }, [open, worker, initial, activeAddress, activeLocality]);

  const clearErr = (k) => setErrors((e) => {
    if (!e[k]) return e;
    const n = { ...e };
    delete n[k];
    return n;
  });
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); clearErr(k); };

  const toggleService = (s) => {
    setForm((f) => {
      const selected = f.selected.includes(s) ? f.selected.filter((x) => x !== s) : [...f.selected, s];
      const qty = { ...f.qty };
      const details = { ...f.details };
      if (selected.includes(s)) { qty[s] = qty[s] || 1; details[s] = details[s] || ""; }
      else { delete qty[s]; delete details[s]; }
      return { ...f, selected, qty, details };
    });
    clearErr("services");
  };

  const setServiceField = (s, k, v) =>
    setForm((f) => ({ ...f, [k]: { ...f[k], [s]: v } }));

  const isMicro = form.type === "micro-task";
  const lineQty = (s) => (isMicro ? Math.max(1, form.qty[s] || 1) : 1);
  const subtotal = form.selected.reduce((sum, s) => sum + worker.rate * lineQty(s), 0);

  const validate = () => {
    const errs = {};
    if (form.selected.length === 0) errs.services = ERR_LABELS.services;
    if (!form.location) errs.location = ERR_LABELS.location;
    if (!isMicro) {
      if (!form.date) errs.date = ERR_LABELS.date;
      if (!form.timeSlot || !TIME_SLOTS.includes(form.timeSlot)) errs.timeSlot = ERR_LABELS.timeSlot;
      if (!form.description.trim()) errs.description = ERR_LABELS.description;
    }
    setErrors(errs);
    return errs;
  };

  const scrollToFirstError = (errs) => {
    const first = ERR_ORDER.find((k) => errs[k] && fieldRefs[k]?.current);
    fieldRefs[first]?.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const resolveAddress = () => {
    if (form.location?.startsWith("addr:")) {
      const a = savedAddresses.find((x) => x.id === form.location.slice(5));
      return a ? `${a.label} — ${[a.flat, a.building, a.street, a.locality, a.city].filter(Boolean).join(", ")}` : null;
    }
    const p = getPlace(form.location);
    return p ? p.name : null;
  };

  const sharedFields = () => ({
    bookingType: form.type,
    pickup: form.pickup,
    date: isMicro ? null : form.date,
    timeSlot: isMicro ? null : form.timeSlot,
    notes: form.notes || "",
    description: form.description || "",
    location: form.location,
    serviceAddress: resolveAddress(),
  });

  const submit = () => {
    const errs = validate();
    if (Object.keys(errs).length) { scrollToFirstError(errs); return; }
    const shared = sharedFields();
    const lines = form.selected.map((s) => ({
      service: s,
      qty: lineQty(s),
      details: form.details[s] || "",
      price: worker.rate * lineQty(s),
    }));

    if (cartKey) {
      // Edit mode: rewrite this line with the first selected service,
      // add any additional selections as new lines.
      const [first, ...rest] = lines;
      updateCartItem(cartKey, {
        ...shared,
        service: first.service,
        items: first.qty,
        details: first.details,
        price: first.price,
      });
      rest.forEach((l) => {
        const key = addToCart({ workerId: worker.id, service: l.service, categoryId: worker.categories[0], qty: l.qty, workerServiceId: workerServiceIdFor(worker, l.service) });
        updateCartItem(key, { ...shared, items: l.qty, details: l.details, price: l.price });
      });
    } else {
      lines.forEach((l) => {
        const key = addToCart({ workerId: worker.id, service: l.service, categoryId: worker.categories[0], qty: l.qty, workerServiceId: workerServiceIdFor(worker, l.service) });
        updateCartItem(key, {
          ...shared,
          service: l.service,
          items: l.qty,
          details: l.details,
          price: l.price,
        });
      });
    }
    setStep("carted");
    onBooked && onBooked(null);
  };

  const close = () => {
    setStep("form");
    setErrors({});
    onClose();
  };

  const errText = (k) => errors[k] && <p className="text-xs font-medium text-gw-danger">{errors[k]}</p>;
  const errBorder = (k) => (errors[k] ? "border-gw-danger" : "");

  return (
    <Modal open={open} onClose={close} title={step === "carted" ? "Added to cart" : `Add to cart — ${worker.name}`} className="max-w-xl">
      {step === "carted" ? (
        <div className="py-4 text-center">
          <CheckCircle2 size={48} className="mx-auto text-gw-success" />
          <p className="mt-3 text-gw-text">
            <span className="font-semibold">{form.selected.length === 1 ? form.selected[0] : `${form.selected.length} services`}</span> with {worker.name} added to your cart.
          </p>
          <p className="mt-2 text-sm text-gw-muted">
            {isMicro
              ? "Instant micro-task — quick turnaround. "
              : `Scheduled for ${form.date} · ${form.timeSlot}. `}
            Estimated charge ₹{subtotal} ({worker.rateUnit}).
            Open the cart icon in the header to add more services and confirm everything together.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button onClick={close}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.keys(errors).length > 0 && (
            <div className="rounded-btn border border-gw-danger/40 bg-gw-danger/5 p-3">
              <p className="text-sm font-bold text-gw-danger">Please complete the following:</p>
              <ul className="mt-1 list-inside list-disc text-sm text-gw-danger">
                {ERR_ORDER.filter((k) => errors[k]).map((k) => <li key={k}>{errors[k]}</li>)}
              </ul>
            </div>
          )}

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

          <div ref={fieldRefs.services}>
            <span className="mb-1.5 block text-sm font-medium text-gw-text">
              Services <span className="text-gw-danger">*</span>
              <span className="ml-1 text-xs font-normal text-gw-muted">select all that apply</span>
            </span>
            <div className={cx("rounded-btn border bg-gw-surface", errors.services ? "border-gw-danger" : "border-gw-border")}>
              {worker.services.map((s) => {
                const checked = form.selected.includes(s);
                return (
                  <div key={s} className="border-b border-gw-border/60 last:border-b-0">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-gw-cream/50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleService(s)}
                        className="h-4 w-4 accent-gw-navy"
                      />
                      <span className="flex-1 text-sm font-medium text-gw-text">{s}</span>
                      <span className="text-xs font-semibold text-gw-muted">₹{worker.rate} {worker.rateUnit}</span>
                    </label>
                    {checked && (
                      <div className="grid gap-2 px-3 pb-3 pl-10 sm:grid-cols-2">
                        {isMicro && (
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-gw-muted">Quantity</span>
                            <Input
                              type="number" min="1"
                              value={form.qty[s] ?? 1}
                              onChange={(e) => setServiceField(s, "qty", Math.max(1, Number(e.target.value) || 1))}
                              className="!py-1.5 text-xs"
                            />
                          </label>
                        )}
                        <label className={cx("block", isMicro && "sm:col-span-2")}>
                          <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-gw-muted">
                            {isMicro ? "Details (pieces, fabric, etc.)" : "Issue / work details"}
                          </span>
                          <Input
                            value={form.details[s] || ""}
                            onChange={(e) => setServiceField(s, "details", e.target.value)}
                            placeholder={isMicro ? "e.g. 12 shirts, 4 trousers" : "e.g. Tap leaking in bathroom"}
                            className="!py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {errText("services")}
            {form.selected.length > 0 && (
              <p className="mt-1.5 text-xs font-semibold text-gw-navy">
                {form.selected.length} service{form.selected.length === 1 ? "" : "s"} selected · Estimated subtotal ₹{subtotal}
              </p>
            )}
          </div>

          <div ref={fieldRefs.location}>
            <span className="mb-1.5 block text-sm font-medium text-gw-text">
              Service location <span className="text-gw-danger">*</span>
            </span>
            <AddressPicker value={form.location} onChange={(v) => set("location", v)} />
            {errText("location")}
          </div>

          {isMicro ? (
            <Field label="Pickup preference">
              <Select value={form.pickup} onChange={(e) => set("pickup", e.target.value)}>
                <option value="home">Pickup from my location</option>
                <option value="worker-comes">Worker comes to me</option>
                <option value="drop-off">I will drop off</option>
              </Select>
            </Field>
          ) : (
            <>
              <div ref={fieldRefs.date} className="grid gap-4 sm:grid-cols-2">
                <Field label="Preferred date" required>
                  <Input type="date" value={form.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => set("date", e.target.value)} className={errBorder("date")} />
                </Field>
                <Field label="Time slot" required>
                  <Select value={form.timeSlot} onChange={(e) => set("timeSlot", e.target.value)} className={errBorder("timeSlot")}>
                    <option value="" disabled>Select a time</option>
                    {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
              </div>
              {(errors.date || errors.timeSlot) && (
                <p className="-mt-2 text-xs font-medium text-gw-danger">{errors.date || errors.timeSlot}</p>
              )}
              <div ref={fieldRefs.description}>
                <Field label="Describe the work" required>
                  <Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. Bathroom tap is leaking; two switches not working…" className={errBorder("description")} />
                </Field>
                {errText("description")}
              </div>
            </>
          )}

          <Field label="Notes for the worker">
            <Input value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Gate instructions, items count, etc." />
          </Field>

          <div className="rounded-btn bg-slate-50 p-3 text-sm text-gw-muted">
            Estimated subtotal: <span className="font-semibold text-gw-text">₹{subtotal}</span>{" "}
            ({worker.rateUnit}). This is an estimate — final charges are confirmed by the worker after assessing the job.
            Payment is made directly to the worker via UPI or cash.
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button onClick={submit}>
              <ShoppingCart size={15} /> Add to cart{form.selected.length > 1 ? ` · ${form.selected.length} services` : ""} · ₹{subtotal}
            </Button>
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
    addReport, currentUser, cart, addToCart, catalogCategories,
  } = useApp();
  const ctxWorker = getWorker(id);
  // API workers (UUID ids) aren't in the mock store — fetch the public bundle.
  const [apiWorker, setApiWorker] = useState(undefined);
  const slugByName = useMemo(() => categorySlugByName(catalogCategories), [catalogCategories]);
  useEffect(() => {
    if (ctxWorker || !id) return;
    let alive = true;
    fetchPublicWorker(id, slugByName)
      .then((w) => { if (alive) setApiWorker(w); })
      .catch(() => { if (alive) setApiWorker(null); });
    return () => { alive = false; };
  }, [id, ctxWorker, slugByName]);
  const worker = ctxWorker || apiWorker;
  const [bookOpen, setBookOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [vouched, setVouched] = useState(false);
  const [apiReviews, setApiReviews] = useState(null); // null=loading/not-api, []=none

  const isApiProfile = !!worker && !ctxWorker && !!apiWorker;
  useEffect(() => {
    if (!isApiProfile || !worker?.id) { setApiReviews(null); return; }
    let alive = true;
    reviewsApi.forWorker(worker.id, "?limit=50")
      .then((res) => { if (alive) setApiReviews(res.items || []); })
      .catch(() => { if (alive) setApiReviews([]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApiProfile, worker?.id]);

  const workerReviews = useMemo(() => {
    if (isApiProfile) {
      return (apiReviews || []).map((r) => ({
        id: r.id, customer: r.customer_name, rating: r.rating,
        text: r.comment || "", date: (r.created_at || "").slice(0, 10),
      }));
    }
    return reviews.filter((r) => r.workerId === id).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [reviews, id, isApiProfile, apiReviews]);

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
                    {worker.publicAddress ? ` · ${worker.publicAddress}` : ""}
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
                        onClick={() => addToCart({ workerId: worker.id, service: s, categoryId: worker.categories[0], workerServiceId: workerServiceIdFor(worker, s) })}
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
