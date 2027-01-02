import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { X, Minus, Plus, Trash2, ShoppingCart, MapPin, CheckCircle2, Zap, CalendarDays, Pencil } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory, MICRO_TASK_CATEGORIES } from "../../data/categories";
import AvatarArt from "../illustrations/AvatarArt";
import Button from "../ui/Button";
import { BookingModal } from "../../pages/public/WorkerProfile";
import AddressModal from "../address/AddressModal";
import { shortAddress, fullAddress } from "../../lib/geo";
import { cx } from "../ui/cx";

export default function CartDrawer({ open, onClose }) {
  const {
    cart, cartCount, updateCartItem, removeCartItem, clearCart,
    getWorker, addBooking, myCustomerId, currentUser,
    activeAddress, isApiCustomer, apiCartTotal, checkoutCart,
  } = useApp();
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [done, setDone] = useState(null); // order id after checkout
  const [checkoutError, setCheckoutError] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const [editItem, setEditItem] = useState(null); // cart item being edited in BookingModal

  const items = useMemo(
    () => cart.map((x) => ({ ...x, worker: getWorker(x.workerId), cat: getCategory(x.categoryId) })),
    [cart, getWorker]
  );

  const isMicro = (it) => it.bookingType ? it.bookingType === "micro-task" : MICRO_TASK_CATEGORIES.includes(it.categoryId);
  const qtyOf = (it) => (it._api ? it.qty ?? 1 : isMicro(it) ? it.items ?? it.qty ?? 1 : 1);
  const priceOf = (it) => {
    if (it._api) return Number(it.lineTotal ?? it.price * qtyOf(it));
    if (!it.worker) return 0;
    return isMicro(it) ? it.worker.rate * qtyOf(it) : it.worker.rate;
  };
  const total = isApiCustomer ? apiCartTotal : items.reduce((s, it) => s + priceOf(it), 0);

  // Real backend checkout — one order, per-worker bookings, idempotent.
  const apiCheckout = async () => {
    if (busy) return;
    if (!activeAddress || !activeAddress.id) { setCheckoutError("Select a service address first."); return; }
    setBusy(true); setCheckoutError("");
    try {
      const order = await checkoutCart({
        addressId: activeAddress.id,
        paymentMethod: payMethod,
        bookingType: "instant",
      });
      setDone({ orderId: order.order_number, count: order.bookings?.length || 0, api: true });
    } catch (e) {
      setCheckoutError(e.message || "Checkout failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const serviceAddressText = () =>
    activeAddress ? `${activeAddress.label} — ${fullAddress(activeAddress) || shortAddress(activeAddress)}` : null;

  const checkout = () => {
    const missing = items.filter((it) => !isMicro(it) && (!it.date || !it.timeSlot));
    if (missing.length) {
      setCheckoutError(`Scheduled services need a date and time slot — click the pencil icon to set them (${missing.length} missing).`);
      return;
    }
    setCheckoutError("");
    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    const sAddr = serviceAddressText();
    const created = [];
    items.forEach((it) => {
      if (!it.worker) return;
      const micro = isMicro(it);
      const qty = qtyOf(it);
      const b = addBooking({
        orderId,
        customer: currentUser.name,
        customerId: myCustomerId,
        workerId: it.worker.id,
        categoryId: it.categoryId,
        service: it.service,
        type: micro ? "micro-task" : "scheduled",
        date: micro ? new Date().toISOString().slice(0, 10) : it.date,
        timeSlot: micro ? "ASAP" : it.timeSlot,
        price: it.worker.rate * qty,
        microTask: micro ? { items: qty, notes: it.details || it.notes || "", pickup: it.pickup || "home" } : null,
        scheduled: micro ? null : { description: it.details || it.description || it.notes || "" },
        notes: it.notes || null,
        payment: { method: "UPI", status: "unpaid", amount: 0 },
        location: it.worker.location,
        serviceAddress: it.serviceAddress || sAddr,
      });
      created.push(b);
    });
    clearCart();
    setDone({ orderId, count: created.length });
  };

  const close = () => {
    setDone(null);
    setAddrModalOpen(false);
    onClose();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  // Portal to <body>: the header uses backdrop-blur, which creates a containing
  // block that would trap position:fixed inside the 72px header strip.
  return createPortal(
    <div className="fixed inset-0 z-[9999]">
      <div className="absolute inset-0 bg-gw-navy-dark/50" onClick={close} />
      <aside className="absolute inset-y-0 right-0 flex h-[100dvh] w-full max-w-[480px] flex-col bg-gw-surface shadow-pop">
        <div className="flex shrink-0 items-center justify-between border-b border-gw-border px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-gw-navy">
            <ShoppingCart size={18} /> Your cart
            {cartCount > 0 && <span className="rounded-full bg-gw-navy px-2 py-0.5 text-xs font-bold text-gw-cream">{cartCount}</span>}
          </h2>
          <button onClick={close} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-cream" aria-label="Close cart">
            <X size={20} />
          </button>
        </div>

        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <CheckCircle2 size={52} className="text-gw-success" />
            <h3 className="text-lg font-bold text-gw-navy">Order placed!</h3>
            <p className="text-sm text-gw-muted">
              Order <span className="font-semibold text-gw-navy">{done.orderId}</span> created {done.count} separate booking
              {done.count === 1 ? "" : "s"} — each worker will confirm independently.
            </p>
            <div className="mt-3 flex gap-2">
              <Link to="/customer/bookings" onClick={close}><Button>View bookings</Button></Link>
              <Button variant="outline" onClick={close}>Keep browsing</Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <ShoppingCart size={44} className="text-gw-sand" />
            <p className="font-semibold text-gw-navy">Your cart is empty</p>
            <p className="text-sm text-gw-muted">Add services from worker cards or profiles to book multiple workers in one order.</p>
            <Link to="/discover" onClick={close}><Button variant="outline">Discover workers</Button></Link>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {items.map((it) => {
                if (it._api) {
                  const qty = qtyOf(it);
                  const price = priceOf(it);
                  return (
                    <div key={it.key} className="rounded-card border border-gw-border bg-gw-bg/60 p-3.5">
                      <div className="flex items-start gap-3">
                        <AvatarArt seed={it.workerId} size={40} className="shrink-0 rounded-xl" />
                        <div className="min-w-0 flex-1">
                          <Link to={`/workers/${it.workerId}`} onClick={close} className="block truncate text-sm font-bold text-gw-navy hover:underline">{it.service}</Link>
                          <Link to={`/workers/${it.workerId}`} onClick={close} className="block truncate text-xs text-gw-muted hover:text-gw-navy">{it.workerName}</Link>
                          <div className="mt-1.5 flex items-center justify-between">
                            <span className="text-sm font-bold text-gw-navy">₹{price} <span className="text-xs font-normal text-gw-muted">{it.pricingType}</span></span>
                            <span className="flex items-center gap-1.5">
                              <button onClick={() => updateCartItem(it.key, { qty: Math.max(1, qty - 1) })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Decrease quantity"><Minus size={13} /></button>
                              <span className="w-5 text-center text-sm font-bold text-gw-navy">{qty}</span>
                              <button onClick={() => updateCartItem(it.key, { qty: qty + 1 })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Increase quantity"><Plus size={13} /></button>
                            </span>
                          </div>
                        </div>
                        <button onClick={() => removeCartItem(it.key)} className="shrink-0 rounded-btn p-1.5 text-gw-muted hover:bg-gw-rose hover:text-gw-danger" aria-label="Remove item" title="Remove">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                }
                if (!it.worker) return null;
                const micro = isMicro(it);
                const qty = qtyOf(it);
                const price = priceOf(it);
                const pickupLabel = { home: "Pickup from my location", "worker-comes": "Worker comes to me", "drop-off": "I will drop off" }[it.pickup];
                return (
                  <div key={it.key} className="rounded-card border border-gw-border bg-gw-bg/60 p-3.5">
                    <div className="flex items-start gap-3">
                      <AvatarArt seed={it.worker.id} size={40} className="shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <Link to={`/workers/${it.worker.id}`} onClick={close} className="block truncate text-sm font-bold text-gw-navy hover:underline">
                          {it.service}
                        </Link>
                        <Link to={`/workers/${it.worker.id}`} onClick={close} className="block truncate text-xs text-gw-muted hover:text-gw-navy">
                          {it.worker.name} · {it.cat ? it.cat.name : ""}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {micro ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gw-success/10 px-2 py-0.5 text-[11px] font-bold text-gw-success">
                              <Zap size={11} /> Instant · Quick turnaround
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gw-navy/10 px-2 py-0.5 text-[11px] font-bold text-gw-navy">
                              <CalendarDays size={11} /> Scheduled{it.date ? ` · ${it.date} ${it.timeSlot || ""}` : ""}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span className="text-sm font-bold text-gw-navy">₹{price} <span className="text-xs font-normal text-gw-muted">{it.worker.rateUnit}{micro && qty > 1 ? ` ×${qty}` : ""}</span></span>
                          {micro && (
                            <span className="flex items-center gap-1.5">
                              <button onClick={() => updateCartItem(it.key, { qty: Math.max(1, qty - 1), items: Math.max(1, qty - 1) })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Decrease quantity"><Minus size={13} /></button>
                              <span className="w-5 text-center text-sm font-bold text-gw-navy">{qty}</span>
                              <button onClick={() => updateCartItem(it.key, { qty: qty + 1, items: qty + 1 })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Increase quantity"><Plus size={13} /></button>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button onClick={() => setEditItem(it)} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-cream hover:text-gw-navy" aria-label="Edit item" title="Edit">
                          <Pencil size={15} />
                        </button>
                        <button onClick={() => removeCartItem(it.key)} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-rose hover:text-gw-danger" aria-label="Remove item" title="Remove">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-1 text-xs text-gw-muted">
                      {micro && pickupLabel && <p>Pickup: {pickupLabel}</p>}
                      {it.serviceAddress && (
                        <p className="flex items-start gap-1"><MapPin size={12} className="mt-0.5 shrink-0" />{it.serviceAddress}</p>
                      )}
                      {it.details && <p className="whitespace-pre-wrap">Details: {it.details}</p>}
                      {(it.description || it.notes) && <p className="whitespace-pre-wrap">“{it.description || it.notes}”</p>}
                      {!micro && (!it.date || !it.timeSlot) && (
                        <p className="font-semibold text-gw-danger">Date and time slot required before checkout.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 border-t border-gw-border bg-gw-surface p-4">
              <div className="mb-3">
                <span className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-gw-muted"><MapPin size={12} /> Service address</span>
                {activeAddress ? (
                  <div className="flex items-center gap-2 rounded-btn border border-gw-border bg-white px-3 py-2">
                    <MapPin size={14} className="shrink-0 text-gw-navy" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-gw-navy">{activeAddress.label} · {shortAddress(activeAddress)}</span>
                      <span className="block truncate text-[11px] text-gw-muted">{fullAddress(activeAddress)}</span>
                    </span>
                    <button onClick={() => setAddrModalOpen(true)} className="shrink-0 text-xs font-bold text-gw-navy hover:underline">Change</button>
                  </div>
                ) : (
                  <Button variant="outline" className="w-full" onClick={() => setAddrModalOpen(true)}>
                    <MapPin size={14} /> Set service address
                  </Button>
                )}
                <p className="mt-1 text-[11px] text-gw-muted">Items keep their own address if set; others use this default.</p>
              </div>
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-gw-muted">Estimated total ({items.length} booking{items.length === 1 ? "" : "s"})</span>
                <span className="text-lg font-bold text-gw-navy">₹{total}</span>
              </div>
              {isApiCustomer && (
                <div className="mb-3">
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gw-muted">Payment method</p>
                  <div className="flex gap-2">
                    {[["cash", "Cash"], ["upi", "UPI"]].map(([v, l]) => (
                      <button key={v} onClick={() => setPayMethod(v)}
                        className={cx("flex-1 rounded-btn border px-3 py-2 text-sm font-semibold", payMethod === v ? "border-gw-navy bg-gw-navy text-gw-cream" : "border-gw-border bg-gw-surface text-gw-body hover:border-gw-sage")}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-gw-muted">Pay the worker directly — no online payment processing.</p>
                </div>
              )}
              <p className="mb-3 text-[11px] text-gw-muted">{isApiCustomer ? "One order — each worker gets an independent booking and confirms separately." : "Each service becomes a separate booking — workers confirm independently. Pay each worker directly via UPI or cash."}</p>
              {checkoutError && <p className="mb-2 text-xs font-semibold text-gw-danger">{checkoutError}</p>}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => { clearCart(); setDone(null); }}>Clear cart</Button>
                <Button className="flex-[2]" disabled={busy} onClick={isApiCustomer ? apiCheckout : checkout}>
                  {busy ? "Placing order…" : "Confirm bookings"}
                </Button>
              </div>
            </div>
          </>
        )}
      </aside>
      {editItem?.worker && (
        <BookingModal
          worker={editItem.worker}
          open={!!editItem}
          cartKey={editItem.key}
          initial={editItem}
          onClose={() => setEditItem(null)}
        />
      )}
      <AddressModal open={addrModalOpen} onClose={() => setAddrModalOpen(false)} />
    </div>,
    document.body
  );
}
