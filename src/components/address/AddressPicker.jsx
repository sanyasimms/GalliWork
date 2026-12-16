import React, { useRef, useState } from "react";
import { Check, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { shortAddress, fullAddress } from "../../lib/geo";
import AddressModal, { ADDRESS_TYPES } from "./AddressModal";
import { cx } from "../ui/cx";

function typeIcon(label) {
  return ADDRESS_TYPES.find((t) => t.id === label)?.icon || MapPin;
}

/**
 * Inline saved-address selector (Swiggy-style cards) for use inside forms.
 * `value` is a location ref: "addr:<id>" for saved addresses or a place id
 * for the broader current area. Adding/editing addresses reuses AddressModal,
 * which owns the persisted global address book.
 */
export default function AddressPicker({ value, onChange }) {
  const {
    savedAddresses, activeAddressId, activeLocality, getPlace,
    deleteAddress,
  } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const activeAtOpen = useRef(null);
  const area = getPlace(activeLocality);

  const openModal = () => {
    activeAtOpen.current = activeAddressId;
    setModalOpen(true);
  };

  const closeModal = () => {
    // If a new default address was just saved, select it for this form too.
    if (activeAddressId && activeAddressId !== activeAtOpen.current) {
      onChange(`addr:${activeAddressId}`);
    }
    activeAtOpen.current = null;
    setModalOpen(false);
  };

  const remove = (a) => {
    deleteAddress(a.id);
    if (value === `addr:${a.id}`) onChange(area ? area.id : "");
  };

  const cardClass = (selected) =>
    cx(
      "flex w-full items-start gap-3 rounded-btn border p-3 text-left transition-colors",
      selected ? "border-gw-navy bg-gw-sand/40 ring-1 ring-gw-navy/30" : "border-gw-border bg-gw-surface hover:border-gw-sage"
    );

  return (
    <div className="space-y-2">
      {savedAddresses.map((a) => {
        const selected = value === `addr:${a.id}`;
        const Icon = typeIcon(a.label);
        return (
          <div key={a.id} className={cardClass(selected)}>
            <button type="button" onClick={() => onChange(`addr:${a.id}`)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
              <span className={cx(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                selected ? "bg-gw-navy text-gw-cream" : "bg-gw-sand/60 text-gw-navy"
              )}>
                <Icon size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gw-navy">{a.label}</span>
                  {a.name && <span className="truncate text-xs text-gw-muted">{a.name}</span>}
                  {a.id === activeAddressId && (
                    <span className="rounded-full bg-gw-mint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gw-navy">Default</span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-sm text-gw-body">{shortAddress(a) || a.address}</span>
                <span className="block truncate text-xs text-gw-muted">{fullAddress(a) || a.address}</span>
                {a.directions && <span className="block truncate text-[11px] text-gw-muted">Directions: {a.directions}</span>}
              </span>
            </button>
            {selected && <Check size={16} className="mt-1 shrink-0 text-gw-navy" />}
            <span className="flex shrink-0 flex-col gap-1">
              <button type="button" onClick={openModal} className="rounded-btn p-1 text-gw-muted hover:bg-gw-cream hover:text-gw-navy" aria-label="Edit addresses" title="Edit">
                <Pencil size={13} />
              </button>
              <button type="button" onClick={() => remove(a)} className="rounded-btn p-1 text-gw-muted hover:bg-gw-rose hover:text-gw-danger" aria-label="Delete address" title="Delete">
                <Trash2 size={13} />
              </button>
            </span>
          </div>
        );
      })}

      {area && (
        <button type="button" onClick={() => onChange(area.id)} className={cardClass(value === area.id)}>
          <span className={cx(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            value === area.id ? "bg-gw-navy text-gw-cream" : "bg-gw-sand/60 text-gw-navy"
          )}>
            <MapPin size={16} />
          </span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-sm font-bold text-gw-navy">Current area</span>
            <span className="block truncate text-sm text-gw-muted">{area.name} — broader locality, no exact address</span>
          </span>
          {value === area.id && <Check size={16} className="mt-1 shrink-0 text-gw-navy" />}
        </button>
      )}

      <button
        type="button"
        onClick={openModal}
        className="flex w-full items-center justify-center gap-2 rounded-btn border border-dashed border-gw-border bg-gw-surface px-3 py-3 text-sm font-semibold text-gw-navy transition-colors hover:border-gw-navy hover:bg-gw-cream"
      >
        <Plus size={15} /> Add a new address
      </button>

      <AddressModal open={modalOpen} onClose={closeModal} />
    </div>
  );
}
