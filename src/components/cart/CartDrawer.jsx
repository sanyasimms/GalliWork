import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { X, Minus, Plus, Trash2, ShoppingCart, MapPin, CheckCircle2 } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory, MICRO_TASK_CATEGORIES } from "../../data/categories";
import AvatarArt from "../illustrations/AvatarArt";
import Button from "../ui/Button";
import Select from "../ui/Select";

const TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00", "18:00-20:00"];

export default function CartDrawer({ open, onClose }) {
  const {
    cart, cartCount, updateCartItem, removeCartItem, clearCart,
    getWorker, addBooking, myCustomerId, currentUser, savedAddresses,
    activeAddress, allPlaces, getPlace,
  } = useApp();
  const [addressSel, setAddressSel] = useState("");
  const [done, setDone] = useState(null); // order id after checkout

  const items = useMemo(
    () => cart.map((x) => ({ ...x, worker: getWorker(x.workerId), cat: getCategory(x.categoryId) })),
    [cart, getWorker]
  );

  const isMicro = (it) => MICRO_TASK_CATEGORIES.includes(it.categoryId);
  const priceOf = (it) => {
    if (!it.worker) return 0;
    const qty = isMicro(it) ? it.qty || 1 : 1;
    return it.worker.rate * qty;
  };
  const total = items.reduce((s, it) => s + priceOf(it), 0);

  const serviceAddressText = () => {
    if (addressSel?.startsWith("addr:")) {
      const a = savedAddresses.find((x) => x.id === addressSel.slice(5));
      return a ? `${a.label} — ${[a.flat, a.building, a.street, a.locality, a.city].filter(Boolean).join(", ")}` : null;
    }
    const p = getPlace(addressSel);
    return p ? p.name : null;
  };

  const checkout = () => {
    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    const sAddr = serviceAddressText();
    const created = [];
    items.forEach((it) => {
      if (!it.worker) return;
      const micro = isMicro(it);
      const qty = micro ? it.qty || 1 : 1;
      const b = addBooking({
        orderId,
        customer: currentUser.name,
        customerId: myCustomerId,
        workerId: it.worker.id,
        categoryId: it.categoryId,
        service: it.service,
        type: micro ? "micro-task" : "scheduled",
        date: it.date || new Date().toISOString().slice(0, 10),
        timeSlot: it.timeSlot || TIME_SLOTS[1],
        price: it.worker.rate * qty,
        microTask: micro ? { items: qty, notes: it.notes || "", pickup: "home" } : null,
        scheduled: micro ? null : { description: it.notes || "" },
        notes: it.notes || null,
        payment: { method: "UPI", status: "unpaid", amount: 0 },
        location: it.worker.location,
        serviceAddress: sAddr,
      });
      created.push(b);
    });
    clearCart();
    setDone({ orderId, count: created.length });
  };

  const close = () => {
    setDone(null);
    setAddressSel("");
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-gw-navy-dark/50" onClick={close} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-gw-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-gw-border px-5 py-4">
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
                if (!it.worker) return null;
                const micro = isMicro(it);
                const price = priceOf(it);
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
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-sm font-bold text-gw-navy">₹{price} <span className="text-xs font-normal text-gw-muted">{it.worker.rateUnit}{micro && it.qty > 1 ? ` ×${it.qty}` : ""}</span></span>
                          {micro && (
                            <span className="flex items-center gap-1.5">
                              <button onClick={() => updateCartItem(it.key, { qty: Math.max(1, (it.qty || 1) - 1) })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Decrease quantity"><Minus size={13} /></button>
                              <span className="w-5 text-center text-sm font-bold text-gw-navy">{it.qty || 1}</span>
                              <button onClick={() => updateCartItem(it.key, { qty: (it.qty || 1) + 1 })} className="rounded-btn border border-gw-border bg-white p-1 text-gw-navy hover:bg-gw-cream" aria-label="Increase quantity"><Plus size={13} /></button>
                            </span>
                          )}
                        </div>
                      </div>
                      <button onClick={() => removeCartItem(it.key)} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-rose hover:text-gw-danger" aria-label="Remove item">
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-gw-muted">Date</span>
                        <input
                          type="date"
                          min={new Date().toISOString().slice(0, 10)}
                          value={it.date || ""}
                          onChange={(e) => updateCartItem(it.key, { date: e.target.value })}
                          className="w-full rounded-btn border border-gw-border bg-white px-2 py-1.5 text-xs focus:border-gw-navy focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-gw-muted">Time slot</span>
                        <Select value={it.timeSlot || TIME_SLOTS[1]} onChange={(e) => updateCartItem(it.key, { timeSlot: e.target.value })}>
                          {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </Select>
                      </label>
                    </div>
                    <input
                      value={it.notes || ""}
                      onChange={(e) => updateCartItem(it.key, { notes: e.target.value })}
                      placeholder="Instructions for this worker…"
                      className="mt-2 w-full rounded-btn border border-gw-border bg-white px-2.5 py-1.5 text-xs focus:border-gw-navy focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-gw-border bg-gw-surface p-4">
              <div className="mb-3">
                <span className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-gw-muted"><MapPin size={12} /> Service address</span>
                <Select value={addressSel || (activeAddress ? `addr:${activeAddress.id}` : "")} onChange={(e) => setAddressSel(e.target.value)}>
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
              </div>
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-gw-muted">Estimated total ({items.length} booking{items.length === 1 ? "" : "s"})</span>
                <span className="text-lg font-bold text-gw-navy">₹{total}</span>
              </div>
              <p className="mb-3 text-[11px] text-gw-muted">Each service becomes a separate booking — workers confirm independently. Pay each worker directly via UPI or cash.</p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => { clearCart(); setDone(null); }}>Clear cart</Button>
                <Button className="flex-[2]" onClick={checkout}>Confirm bookings</Button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
