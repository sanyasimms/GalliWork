import React, { useState } from "react";
import { MapPin, Check, Home, Plus, Trash2, Map as MapIcon } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { LOCALITIES } from "../../data/localities";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import LocationPickerMap from "../../components/LocationPickerMap";
import { cx } from "../../components/ui/cx";

const TYPE_LABEL = { locality: "Locality", hostel: "Hostel", pg: "PG", apartment: "Apartment", society: "Society", custom: "My pin" };

export default function Locations() {
  const { locations, toggleLocation, isLocation, activeLocality, setActiveLocality, customPlaces, addCustomPlace, removeCustomPlace } = useApp();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(null); // place being re-pinned

  const confirmPlace = (place) => {
    const saved = addCustomPlace(place);
    setActiveLocality(saved.id);
    setPicking(false);
    setEditing(null);
  };

  const allPlaces = [...LOCALITIES, ...customPlaces];

  return (
    <PageShell>
      <PageHeader
        title="My locations"
        subtitle="Save your hostel, PG, apartment or society — or drop a pin on the map — so workers know where to come."
      />

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
              <Home size={17} className="text-gw-primary" /> Active location
            </h2>
            <p className="mt-1 text-sm text-gw-muted">
              Worker discovery, distance and pricing context use this location.
            </p>
          </div>
          <Button onClick={() => { setEditing(null); setPicking(true); }}>
            <MapIcon size={15} /> Add on map
          </Button>
        </div>
        <div className="mt-3">
          <select
            value={activeLocality}
            onChange={(e) => setActiveLocality(e.target.value)}
            className="w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm focus:border-gw-primary focus:outline-none sm:w-96"
            aria-label="Active location"
          >
            {allPlaces.map((l) => (
              <option key={l.id} value={l.id}>{l.name} · {TYPE_LABEL[l.type] || l.type}</option>
            ))}
          </select>
        </div>
      </Card>

      {picking && (
        <Card className="mt-6 overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-gw-border px-4 py-3">
            <h3 className="text-sm font-semibold text-gw-text">
              {editing ? `Move pin · ${editing.name}` : "Drop a pin on the map"}
            </h3>
            <button onClick={() => { setPicking(false); setEditing(null); }} className="text-sm font-semibold text-gw-muted hover:text-gw-navy">Close</button>
          </div>
          <div className="h-[380px]">
            <LocationPickerMap
              initial={editing || undefined}
              onConfirm={confirmPlace}
              onCancel={() => { setPicking(false); setEditing(null); }}
            />
          </div>
        </Card>
      )}

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-base font-semibold text-gw-text">Saved places ({allPlaces.filter((l) => isLocation(l.id) || l.type === "custom").length})</h2>
        <Button variant="outline" size="sm" onClick={() => { setEditing(null); setPicking(true); }}>
          <Plus size={14} /> Add location
        </Button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {allPlaces.map((l) => {
          const isCustom = l.type === "custom";
          const saved = isCustom || isLocation(l.id);
          const active = activeLocality === l.id;
          return (
            <div
              key={l.id}
              className={cx(
                "rounded-card border p-4 transition-shadow hover:shadow-pop",
                saved ? "border-gw-primary bg-gw-peach/50" : "border-gw-border bg-gw-surface"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <button onClick={() => setActiveLocality(l.id)} className="flex min-w-0 items-center gap-2 text-left">
                  <MapPin size={16} className={saved ? "shrink-0 text-gw-primary" : "shrink-0 text-gw-muted"} />
                  <span className="truncate font-semibold text-gw-text">{l.name}</span>
                </button>
                {saved && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gw-primary text-white">
                    <Check size={12} />
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge tone={isCustom ? "teal" : "gray"}>{TYPE_LABEL[l.type] || l.type}</Badge>
                {active && <Badge tone="green">active</Badge>}
              </div>
              <p className="mt-2 truncate text-xs text-gw-muted">{l.address}</p>
              <div className="mt-2 flex items-center gap-3 text-xs font-medium">
                {isCustom ? (
                  <>
                    <button onClick={() => { setEditing(l); setPicking(true); }} className="text-gw-primary hover:underline">Move pin</button>
                    <button onClick={() => removeCustomPlace(l.id)} className="flex items-center gap-1 text-gw-danger hover:underline"><Trash2 size={11} /> Remove</button>
                  </>
                ) : (
                  <button onClick={() => toggleLocation(l.id)} className="text-gw-primary hover:underline">
                    {saved ? "Saved — tap to remove" : "Tap to save this place"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}
