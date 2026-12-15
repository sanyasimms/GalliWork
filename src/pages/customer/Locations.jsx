import React from "react";
import { MapPin, Check, Home } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { LOCALITIES } from "../../data/localities";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import { cx } from "../../components/ui/cx";

const TYPE_LABEL = { locality: "Locality", hostel: "Hostel", pg: "PG", apartment: "Apartment", society: "Society" };

export default function Locations() {
  const { locations, toggleLocation, isLocation, activeLocality, setActiveLocality } = useApp();

  return (
    <PageShell>
      <PageHeader
        title="My locations"
        subtitle="Save your hostel, PG, apartment or society so workers know where to come. Your active location drives discovery."
      />

      <Card className="mt-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
          <Home size={17} className="text-gw-primary" /> Active location
        </h2>
        <p className="mt-1 text-sm text-gw-muted">
          Worker discovery, distance and pricing context use this location. Tap a saved place below or pick any area.
        </p>
        <div className="mt-3">
          <select
            value={activeLocality}
            onChange={(e) => setActiveLocality(e.target.value)}
            className="w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm focus:border-gw-primary focus:outline-none sm:w-96"
            aria-label="Active location"
          >
            {LOCALITIES.map((l) => (
              <option key={l.id} value={l.id}>{l.name} · {TYPE_LABEL[l.type]}</option>
            ))}
          </select>
        </div>
      </Card>

      <h2 className="mt-8 text-base font-semibold text-gw-text">Saved places ({locations.length})</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LOCALITIES.map((l) => {
          const saved = isLocation(l.id);
          const active = activeLocality === l.id;
          return (
            <button
              key={l.id}
              onClick={() => toggleLocation(l.id)}
              className={cx(
                "rounded-card border p-4 text-left shadow-card transition-shadow hover:shadow-pop",
                saved ? "border-gw-primary bg-teal-50/50" : "border-gw-border bg-gw-surface"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin size={16} className={saved ? "text-gw-primary" : "text-gw-muted"} />
                  <span className="font-semibold text-gw-text">{l.name}</span>
                </div>
                {saved && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gw-primary text-white">
                    <Check size={12} />
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge tone="gray">{TYPE_LABEL[l.type]}</Badge>
                {active && <Badge tone="teal">active</Badge>}
              </div>
              <p className="mt-2 text-xs text-gw-muted">{l.address}</p>
              <p className="mt-2 text-xs font-medium text-gw-primary">
                {saved ? "Saved — tap to remove" : "Tap to save this place"}
              </p>
            </button>
          );
        })}
      </div>
    </PageShell>
  );
}
