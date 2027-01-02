import React, { useState } from "react";
import { MapPin, Home, Briefcase, Building2, Plus, Pencil, Trash2, Check } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { shortAddress, fullAddress } from "../../lib/geo";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import AddressModal from "../../components/address/AddressModal";
import { cx } from "../../components/ui/cx";

const LABEL_ICON = { Home, Work: Briefcase, Other: Building2, Hostel: Home };

export default function Locations() {
  const { savedAddresses, activeAddressId, setActiveAddress, deleteAddress } = useApp();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <PageShell>
      <PageHeader
        title="My addresses"
        subtitle="Your saved service addresses. The active one is used for worker discovery and bookings — change it anytime from the location button at the top of the page."
      />

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
              <Home size={17} className="text-gw-primary" /> Saved addresses ({savedAddresses.length})
            </h2>
            <p className="mt-1 text-sm text-gw-muted">
              Add Home, Work, Hostel or Other addresses — pick them on the map, by search, or from your current location.
            </p>
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Manage addresses
          </Button>
        </div>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {savedAddresses.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <p className="py-6 text-center text-sm text-gw-muted">
              No saved addresses yet. Tap "Manage addresses" to add your first one.
            </p>
          </Card>
        )}
        {savedAddresses.map((a) => {
          const active = a.id === activeAddressId;
          const Icon = LABEL_ICON[a.label] || MapPin;
          return (
            <div
              key={a.id}
              className={cx(
                "rounded-card border p-4 transition-shadow hover:shadow-pop",
                active ? "border-gw-navy bg-gw-sand/40" : "border-gw-border bg-gw-surface"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-gw-navy text-gw-cream" : "bg-gw-sand/60 text-gw-navy")}>
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-gw-navy">{a.label}</span>
                      {active && <Badge tone="green">active</Badge>}
                    </div>
                    <div className="truncate text-xs text-gw-muted">{shortAddress(a) || a.name}</div>
                  </div>
                </div>
                {active && <Check size={16} className="shrink-0 text-gw-primary" />}
              </div>
              <p className="mt-2 line-clamp-2 text-xs text-gw-muted">{fullAddress(a) || a.address}</p>
              {a.landmark && <p className="mt-1 text-xs text-gw-muted">Landmark: {a.landmark}</p>}
              <div className="mt-3 flex items-center gap-3 text-xs font-medium">
                {!active && (
                  <button onClick={() => setActiveAddress(a.id)} className="text-gw-primary hover:underline">
                    Set as my location
                  </button>
                )}
                <button onClick={() => { setActiveAddress(a.id); setModalOpen(true); }} className="flex items-center gap-1 text-gw-muted hover:text-gw-navy">
                  <Pencil size={11} /> Edit
                </button>
                <button onClick={() => deleteAddress(a.id)} className="flex items-center gap-1 text-gw-danger hover:underline">
                  <Trash2 size={11} /> Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <AddressModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </PageShell>
  );
}
