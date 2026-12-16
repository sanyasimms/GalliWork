import React, { useEffect, useRef, useState } from "react";
import {
  Search, LocateFixed, Map as MapIcon, Home, Briefcase, Building2,
  Plus, Pencil, Trash2, Check, Loader2, ChevronRight, Navigation,
  BedDouble, GraduationCap, Users, MapPin,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { searchAddresses, reverseGeocode, getCurrentPosition, shortAddress, fullAddress } from "../../lib/geo";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Field from "../ui/Field";
import Select from "../ui/Select";
import Badge from "../ui/Badge";
import LocationPickerMap from "../LocationPickerMap";
import { cx } from "../ui/cx";

export const ADDRESS_TYPES = [
  { id: "Home", icon: Home },
  { id: "Work", icon: Briefcase },
  { id: "Hostel", icon: BedDouble },
  { id: "PG", icon: GraduationCap },
  { id: "Apartment", icon: Building2 },
  { id: "Society", icon: Users },
  { id: "Other", icon: MapPin },
];

const LABELS = ADDRESS_TYPES;

const emptyDraft = {
  label: "Home", receiverName: "", phone: "",
  flat: "", floor: "", building: "", street: "", locality: "", city: "", state: "", pincode: "",
  landmark: "", name: "", address: "", lat: null, lng: null,
};

function partsToDraft(parts = {}, lat, lng, display = {}) {
  return {
    ...emptyDraft,
    building: parts.building || "",
    street: parts.house || parts.street || "",
    locality: parts.locality || "",
    city: parts.city || "",
    state: parts.state || "",
    pincode: parts.pincode || "",
    name: display.name || "",
    address: display.address || "",
    lat, lng,
  };
}

function LabelPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {LABELS.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={cx(
            "flex min-w-[4.5rem] flex-1 items-center justify-center gap-1.5 rounded-btn border px-2 py-2 text-xs font-semibold transition-colors",
            value === id ? "border-gw-navy bg-gw-navy text-gw-cream" : "border-gw-border bg-gw-surface text-gw-body hover:border-gw-sage"
          )}
        >
          <Icon size={13} /> {id}
        </button>
      ))}
    </div>
  );
}

export default function AddressModal({ open, onClose }) {
  const { savedAddresses, activeAddressId, saveAddress, deleteAddress, setActiveAddress } = useApp();
  const [step, setStep] = useState("list"); // list | menu | search | geo | map | confirm | form
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [geoState, setGeoState] = useState("idle"); // idle | loading | error
  const [geoError, setGeoError] = useState("");
  const [makeDefault, setMakeDefault] = useState(true);
  const debounce = useRef(null);

  useEffect(() => {
    if (open) { setStep("list"); setDraft(emptyDraft); setEditingId(null); setQuery(""); setSuggestions([]); setGeoState("idle"); setMakeDefault(true); }
  }, [open]);

  // Debounced address search
  useEffect(() => {
    if (step !== "search") return undefined;
    clearTimeout(debounce.current);
    if (query.trim().length < 3) { setSuggestions([]); return undefined; }
    debounce.current = setTimeout(async () => {
      setSearching(true);
      setSuggestions(await searchAddresses(query));
      setSearching(false);
    }, 450);
    return () => clearTimeout(debounce.current);
  }, [query, step]);

  const goConfirm = (d) => { setDraft(d); setStep("confirm"); };

  const pickSuggestion = async (s) => {
    const geo = await reverseGeocode(s.lat, s.lng);
    goConfirm(partsToDraft({ ...(s.raw?.address || {}), ...geo.parts }, s.lat, s.lng, { name: s.name, address: s.address }));
  };

  const useCurrentLocation = async () => {
    setGeoState("loading");
    setGeoError("");
    try {
      const pos = await getCurrentPosition();
      const { coords } = pos;
      const geo = await reverseGeocode(coords.latitude, coords.longitude);
      goConfirm(partsToDraft(geo.parts, coords.latitude, coords.longitude, { name: geo.name, address: geo.address }));
    } catch (e) {
      setGeoState("error");
      setGeoError(
        e.code === 1 ? "Location permission denied. You can allow it in browser settings, or pick on the map instead."
        : e.code === 2 ? "Your location is unavailable right now."
        : e.code === 3 ? "Location request timed out. Try again or pick on the map."
        : "Couldn't get your location. Try again or pick on the map."
      );
    }
  };

  const confirmAddress = () => {
    const saved = saveAddress(draft);
    if (makeDefault) setActiveAddress(saved.id);
    onClose();
  };

  const saveForm = () => {
    const saved = saveAddress({ ...draft, id: editingId || undefined });
    if (makeDefault) setActiveAddress(saved.id);
    onClose();
  };

  const startEdit = (addr) => {
    setDraft({ ...emptyDraft, ...addr });
    setEditingId(addr.id);
    setStep("form");
  };

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  const hasCoords = draft.lat != null && draft.lng != null;

  return (
    <Modal open={open} onClose={onClose} title="Select service location" className="max-w-2xl">
      {/* ============ LIST ============ */}
      {step === "list" && (
        <div>
          <p className="text-sm text-gw-muted">Choose where the worker should come. Saved addresses make rebooking one tap.</p>

          <div className="mt-4 space-y-2">
            {savedAddresses.length === 0 && (
              <div className="rounded-btn border border-dashed border-gw-border p-4 text-center text-sm text-gw-muted">
                No saved addresses yet — add one below.
              </div>
            )}
            {savedAddresses.map((a) => {
              const active = a.id === activeAddressId;
              return (
                <div
                  key={a.id}
                  className={cx(
                    "flex items-center gap-3 rounded-btn border p-3 transition-colors",
                    active ? "border-gw-navy bg-gw-sand/40" : "border-gw-border hover:border-gw-sage"
                  )}
                >
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", active ? "bg-gw-navy text-gw-cream" : "bg-gw-sand/60 text-gw-navy")}>
                    {(() => { const Icon = LABELS.find((l) => l.id === a.label)?.icon || MapIcon; return <Icon size={16} />; })()}
                  </span>
                  <button onClick={() => goConfirm({ ...emptyDraft, ...a })} className="min-w-0 flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-gw-navy">{a.label}</span>
                      {active && <Badge tone="green">current</Badge>}
                    </div>
                    <div className="truncate text-sm text-gw-body">{shortAddress(a) || a.name}</div>
                    <div className="truncate text-xs text-gw-muted">{fullAddress(a) || a.address}</div>
                  </button>
                  <button onClick={() => startEdit(a)} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-sand/60" aria-label="Edit address"><Pencil size={15} /></button>
                  <button onClick={() => deleteAddress(a.id)} className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-rose hover:text-gw-danger" aria-label="Delete address"><Trash2 size={15} /></button>
                  <button onClick={() => goConfirm({ ...emptyDraft, ...a })} className="shrink-0 rounded-btn bg-gw-navy px-3 py-1.5 text-xs font-bold text-gw-cream hover:bg-gw-navy-dark">
                    {active ? "Selected" : "Select"}
                  </button>
                </div>
              );
            })}
          </div>

          <Button className="mt-4 w-full" onClick={() => setStep("menu")}>
            <Plus size={15} /> Add new address
          </Button>
        </div>
      )}

      {/* ============ ADD MENU ============ */}
      {step === "menu" && (
        <div>
          <button onClick={() => setStep("list")} className="mb-3 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <h3 className="text-base font-bold text-gw-navy">Add a new address</h3>
          <div className="mt-4 grid gap-3">
            {[
              { icon: Search, title: "Search address", sub: "Type an area, street, building or landmark", step: "search" },
              { icon: LocateFixed, title: "Use my current location", sub: "Share GPS only when you tap — never tracked silently", step: "geo" },
              { icon: MapIcon, title: "Pick on map", sub: "Drop a pin where the worker should come", step: "map" },
            ].map((o) => (
              <button
                key={o.step}
                onClick={() => setStep(o.step)}
                className="flex items-center gap-3 rounded-btn border border-gw-border bg-gw-surface p-4 text-left transition-colors hover:border-gw-navy"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gw-sand/60 text-gw-navy"><o.icon size={18} /></span>
                <span className="flex-1">
                  <span className="block text-sm font-bold text-gw-navy">{o.title}</span>
                  <span className="block text-xs text-gw-muted">{o.sub}</span>
                </span>
                <ChevronRight size={16} className="text-gw-muted" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============ SEARCH ============ */}
      {step === "search" && (
        <div>
          <button onClick={() => setStep("menu")} className="mb-3 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <h3 className="text-base font-bold text-gw-navy">Search address</h3>
          <div className="relative mt-3">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gw-muted" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Area, street, building or landmark…"
              className="pl-9"
            />
          </div>
          <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {searching && <p className="flex items-center gap-2 p-2 text-sm text-gw-muted"><Loader2 size={14} className="animate-spin" /> Searching…</p>}
            {!searching && query.trim().length >= 3 && suggestions.length === 0 && (
              <p className="p-2 text-sm text-gw-muted">No matches — try a nearby landmark or area name.</p>
            )}
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => pickSuggestion(s)}
                className="flex w-full items-start gap-2.5 rounded-btn p-2.5 text-left hover:bg-gw-sand/40"
              >
                <MapPinIcon />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gw-navy">{s.name}</span>
                  <span className="block truncate text-xs text-gw-muted">{s.address}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============ CURRENT LOCATION ============ */}
      {step === "geo" && (
        <div className="py-4 text-center">
          <button onClick={() => setStep("menu")} className="mb-4 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gw-mint text-gw-navy"><LocateFixed size={24} /></span>
          <h3 className="mt-3 text-base font-bold text-gw-navy">Use current location</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-gw-muted">
            We'll ask your browser for permission once. Your exact position is only used to fill this address — GalliWork never tracks you silently.
          </p>
          {geoState === "error" && <p className="mt-3 text-sm font-medium text-gw-danger">{geoError}</p>}
          <Button className="mt-5" onClick={useCurrentLocation} disabled={geoState === "loading"}>
            {geoState === "loading" ? <><Loader2 size={15} className="animate-spin" /> Getting location…</> : <><Navigation size={15} /> Share my location</>}
          </Button>
        </div>
      )}

      {/* ============ MAP ============ */}
      {step === "map" && (
        <div>
          <button onClick={() => setStep("menu")} className="mb-3 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <h3 className="text-base font-bold text-gw-navy">Pick on map</h3>
          <p className="mt-1 text-sm text-gw-muted">Tap the map or drag the pin to your exact spot.</p>
          <div className="mt-3 h-[320px] overflow-hidden rounded-btn border border-gw-border">
            <LocationPickerMap
              initial={hasCoords ? draft : undefined}
              confirmLabel="Continue"
              onConfirm={(place) => goConfirm({ ...partsToDraft(place.parts, place.lat, place.lng, place), landmark: draft.landmark })}
            />
          </div>
        </div>
      )}

      {/* ============ CONFIRM ============ */}
      {step === "confirm" && (
        <div>
          <button onClick={() => setStep(savedAddresses.length ? "list" : "menu")} className="mb-3 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <h3 className="text-base font-bold text-gw-navy">Confirm your address</h3>

          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="h-36 overflow-hidden rounded-btn border border-gw-border sm:col-span-2">
              {hasCoords ? (
                <LocationPickerMap initial={draft} interactive={false} />
              ) : (
                <div className="flex h-full items-center justify-center bg-gw-bg text-sm text-gw-muted">No map preview</div>
              )}
            </div>

            <div className="sm:col-span-2">
              <LabelPicker value={draft.label} onChange={(v) => set("label", v)} />
            </div>

            <Field label="Receiver name (optional)">
              <Input value={draft.receiverName} onChange={(e) => set("receiverName", e.target.value)} placeholder="e.g. Aarav" />
            </Field>
            <Field label="Phone (optional)">
              <Input value={draft.phone} onChange={(e) => set("phone", e.target.value)} placeholder="e.g. 98765 43210" inputMode="tel" />
            </Field>
            <Field label="Landmark / nearby place">
              <Input value={draft.landmark} onChange={(e) => set("landmark", e.target.value)} placeholder="e.g. Near City Hospital, blue gate" />
            </Field>
            <Field label="Flat / house no.">
              <Input value={draft.flat} onChange={(e) => set("flat", e.target.value)} placeholder="e.g. 302, Tower B" />
            </Field>
            <Field label="Floor (optional)">
              <Input value={draft.floor} onChange={(e) => set("floor", e.target.value)} placeholder="e.g. 3rd floor" />
            </Field>

            <div className="rounded-btn bg-gw-bg p-3 sm:col-span-2">
              <div className="text-sm font-bold text-gw-navy">{shortAddress(draft) || draft.name || "Selected location"}</div>
              <div className="mt-0.5 text-sm text-gw-body">{fullAddress(draft) || draft.address}</div>
              {draft.landmark && <div className="mt-0.5 text-xs text-gw-muted">Landmark: {draft.landmark}</div>}
              {hasCoords && <div className="mt-0.5 text-xs text-gw-muted">{draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}</div>}
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm font-medium text-gw-text">
            <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} className="h-4 w-4 accent-gw-navy" />
            Save as my default service address
          </label>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={() => setStep("form")}>Edit details</Button>
            <Button className="flex-1" onClick={confirmAddress}>
              <Check size={15} /> Confirm location
            </Button>
          </div>
        </div>
      )}

      {/* ============ FULL FORM (edit) ============ */}
      {step === "form" && (
        <div>
          <button onClick={() => setStep(draft.id || editingId ? "list" : "confirm")} className="mb-3 text-sm font-semibold text-gw-muted hover:text-gw-navy">← Back</button>
          <h3 className="text-base font-bold text-gw-navy">{editingId ? "Edit address" : "Address details"}</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><LabelPicker value={draft.label} onChange={(v) => set("label", v)} /></div>
            <Field label="Receiver name"><Input value={draft.receiverName} onChange={(e) => set("receiverName", e.target.value)} /></Field>
            <Field label="Phone"><Input value={draft.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" /></Field>
            <Field label="Flat / house no."><Input value={draft.flat} onChange={(e) => set("flat", e.target.value)} /></Field>
            <Field label="Floor"><Input value={draft.floor} onChange={(e) => set("floor", e.target.value)} placeholder="e.g. 3rd floor" /></Field>
            <Field label="Building / society"><Input value={draft.building} onChange={(e) => set("building", e.target.value)} /></Field>
            <Field label="Street"><Input value={draft.street} onChange={(e) => set("street", e.target.value)} /></Field>
            <Field label="Locality"><Input value={draft.locality} onChange={(e) => set("locality", e.target.value)} /></Field>
            <Field label="City"><Input value={draft.city} onChange={(e) => set("city", e.target.value)} /></Field>
            <Field label="State"><Input value={draft.state} onChange={(e) => set("state", e.target.value)} /></Field>
            <Field label="PIN code"><Input value={draft.pincode} onChange={(e) => set("pincode", e.target.value)} inputMode="numeric" /></Field>
            <Field label="Landmark"><Input value={draft.landmark} onChange={(e) => set("landmark", e.target.value)} /></Field>
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm font-medium text-gw-text">
            <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} className="h-4 w-4 accent-gw-navy" />
            Save as my default service address
          </label>
          <Button className="mt-4 w-full" onClick={saveForm}><Check size={15} /> Save address</Button>
        </div>
      )}
    </Modal>
  );
}

function MapPinIcon() {
  return (
    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gw-sand/60 text-gw-navy">
      <MapIcon size={14} />
    </span>
  );
}
