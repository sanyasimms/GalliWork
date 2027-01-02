import React, { useState } from "react";
import { Star, Pencil, Trash2, MapPin, Plus, Navigation, Store, Repeat } from "lucide-react";
import AddressModal from "../address/AddressModal";
import { searchAddresses, shortAddress, fullAddress } from "../../lib/geo";
import { cx } from "../ui/cx";
import Select from "../ui/Select";
import Input from "../ui/Input";

export const SERVICE_MODES = [
  { id: "visit", label: "I visit customers", desc: "You travel to the customer's location", icon: Navigation },
  { id: "shop", label: "Customers visit my shop", desc: "Customers come to your workplace", icon: Store },
  { id: "both", label: "Both", desc: "You do home visits and host customers", icon: Repeat },
];

const RADIUS_OPTIONS = [2, 3, 4, 5];

/**
 * Worker working-locations manager — reuses AddressModal (search / GPS /
 * map pin / manual entry) scoped to a caller-supplied location list.
 * Controlled component: parents own storage (signup draft or AppContext).
 */
export default function WorkLocationsPanel({
  locations = [],
  serviceMode = "visit",
  onServiceMode,
  onSaveLocation,
  onDeleteLocation,
  onSetPrimary,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editLoc, setEditLoc] = useState(null);
  const [customRadiusFor, setCustomRadiusFor] = useState(null);

  const primary = locations.find((l) => l.isPrimary) || locations[0] || null;

  // Best-effort geocode so distance matching works even for typed addresses.
  // Saves immediately, then back-fills coords in the background (upsert by id).
  const handleSave = (rec) => {
    const out = { ...rec };
    onSaveLocation(out);
    if (out.lat == null) {
      const q = [out.flat, out.building, out.street, out.locality, out.city, out.pincode]
        .filter(Boolean).join(", ");
      searchAddresses(q, 1).then((hits) => {
        if (hits[0]) onSaveLocation({ ...out, lat: hits[0].lat, lng: hits[0].lng });
      });
    }
    return out;
  };

  const openAdd = () => { setEditLoc(null); setModalOpen(true); };
  const openEdit = (loc) => { setEditLoc(loc); setModalOpen(true); };

  const setRadius = (loc, km) =>
    onSaveLocation({ ...loc, radiusKm: Number(km) || 5 });

  return (
    <div className="space-y-4">
      {/* Service mode */}
      <div>
        <p className="mb-1.5 text-sm font-medium text-gw-text">How do you provide services? <span className="text-gw-danger">*</span></p>
        <div className="grid gap-2 sm:grid-cols-3">
          {SERVICE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onServiceMode(m.id)}
              className={cx(
                "rounded-btn border p-3 text-left transition-colors",
                serviceMode === m.id ? "border-gw-navy bg-gw-peach" : "border-gw-border bg-gw-surface hover:border-gw-navy/50"
              )}
            >
              <m.icon size={16} className={serviceMode === m.id ? "text-gw-navy" : "text-gw-muted"} />
              <div className="mt-1 text-sm font-semibold text-gw-text">{m.label}</div>
              <div className="text-[11px] text-gw-muted">{m.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Locations */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-sm font-medium text-gw-text">Working locations <span className="text-gw-danger">*</span></p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 text-xs font-bold text-gw-navy hover:underline"
          >
            <Plus size={13} /> Add location
          </button>
        </div>

        {locations.length === 0 ? (
          <button
            type="button"
            onClick={openAdd}
            className="flex w-full items-center justify-center gap-2 rounded-btn border border-dashed border-gw-border bg-gw-bg px-3 py-4 text-sm font-semibold text-gw-navy transition-colors hover:border-gw-navy"
          >
            <MapPin size={15} /> Add your first working location
          </button>
        ) : (
          <div className="space-y-2">
            {locations.map((loc) => {
              const isPrimary = loc.isPrimary || primary?.id === loc.id;
              const customRadius = !RADIUS_OPTIONS.includes(loc.radiusKm ?? 5);
              return (
                <div
                  key={loc.id}
                  className={cx(
                    "rounded-btn border p-3",
                    isPrimary ? "border-gw-navy bg-gw-sand/40" : "border-gw-border bg-gw-surface"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className={cx(
                      "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                      isPrimary ? "bg-gw-navy text-gw-cream" : "bg-gw-sand/60 text-gw-navy"
                    )}>
                      <MapPin size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-gw-navy">{loc.label || "Location"}</span>
                        {isPrimary && (
                          <span className="rounded-full bg-gw-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gw-cream">Primary</span>
                        )}
                        {loc.public && serviceMode !== "visit" && (
                          <span className="rounded-full bg-gw-mint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gw-navy">Public shop</span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-sm text-gw-body">{shortAddress(loc) || loc.name}</div>
                      <div className="truncate text-xs text-gw-muted">{fullAddress(loc) || loc.address}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!isPrimary && (
                        <button
                          type="button"
                          onClick={() => onSetPrimary(loc.id)}
                          className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-cream hover:text-gw-navy"
                          title="Set as primary"
                          aria-label="Set as primary"
                        >
                          <Star size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(loc)}
                        className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-cream hover:text-gw-navy"
                        aria-label="Edit location"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLocation(loc.id)}
                        className="rounded-btn p-1.5 text-gw-muted hover:bg-gw-rose hover:text-gw-danger"
                        aria-label="Delete location"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-gw-border/60 pt-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-gw-muted">
                      Service radius
                      <Select
                        value={customRadius ? "custom" : String(loc.radiusKm ?? 5)}
                        onChange={(e) => {
                          if (e.target.value === "custom") setCustomRadiusFor(loc.id);
                          else { setCustomRadiusFor(null); setRadius(loc, e.target.value); }
                        }}
                        className="!w-auto !py-1 !pl-2 !pr-6 text-xs"
                      >
                        {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{r} km</option>)}
                        <option value="custom">Custom</option>
                      </Select>
                    </label>
                    {customRadius && customRadiusFor === loc.id && (
                      <span className="flex items-center gap-1 text-xs text-gw-muted">
                        <Input
                          type="number" min="1" max="50"
                          defaultValue={loc.radiusKm}
                          onBlur={(e) => { setRadius(loc, e.target.value); setCustomRadiusFor(null); }}
                          className="!w-20 !py-1 !px-2 text-xs"
                          placeholder="km"
                        />
                        km
                      </span>
                    )}
                    {serviceMode !== "visit" && (
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gw-body">
                        <input
                          type="checkbox"
                          checked={!!loc.public}
                          onChange={(e) => onSaveLocation({ ...loc, public: e.target.checked })}
                          className="h-3.5 w-3.5 accent-gw-navy"
                        />
                        Show shop address publicly
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-2 text-[11px] text-gw-muted">
          Radius = how far from this working location you'll travel for bookings. Customers only see your
          approved public locality — never your exact house/room number unless you mark a shop address public.
        </p>
      </div>

      <AddressModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditLoc(null); }}
        title={editLoc ? "Edit working location" : "Add working location"}
        addresses={locations}
        activeId={primary?.id || null}
        activeLabel="primary"
        editAddress={editLoc}
        onSave={handleSave}
        onDelete={(id) => onDeleteLocation(id)}
        onActivate={(id) => onSetPrimary(id)}
      />
    </div>
  );
}
