import React, { useCallback, useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Loader2 } from "lucide-react";
import Button from "./ui/Button";
import { reverseGeocode } from "../lib/geo";

const CENTER = [12.9716, 77.5946]; // Bengaluru

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#17243b;border:3px solid #fff;box-shadow:0 2px 8px rgba(23,36,59,.4);display:flex;align-items:center;justify-content:center"><div style="width:10px;height:10px;border-radius:50%;background:#F7F1E7;transform:rotate(45deg)"></div></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

function ClickHandler({ onPick, enabled }) {
  useMapEvents({
    click: (e) => enabled && onPick([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

/**
 * Interactive map picker. Click the map or drag the pin.
 * onPick(latlng) fires on every move; onConfirm(place) receives
 * { name, address, lat, lng, type: "custom", parts }.
 * interactive={false} renders a read-only preview.
 */
export default function LocationPickerMap({ initial, onPick, onConfirm, onCancel, confirmLabel = "Use this location", interactive = true }) {
  const start = initial?.lat && initial?.lng ? [initial.lat, initial.lng] : CENTER;
  const [point, setPoint] = useState(start);
  const [geo, setGeo] = useState(initial ? { name: initial.name, address: initial.address } : null);
  const [loading, setLoading] = useState(false);

  const pick = useCallback(async (latlng) => {
    setPoint(latlng);
    onPick?.(latlng);
    setGeo(null);
    setLoading(true);
    const g = await reverseGeocode(latlng[0], latlng[1]);
    setGeo(g);
    setLoading(false);
  }, [onPick]);

  // Reverse-geocode the initial point once
  useEffect(() => {
    if (initial?.lat && initial?.lng && !initial.name) pick(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = () => {
    onConfirm?.({
      name: geo?.name || "Custom location",
      address: geo?.address || `${point[0].toFixed(5)}, ${point[1].toFixed(5)}`,
      parts: geo?.parts || {},
      lat: point[0],
      lng: point[1],
      type: "custom",
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <MapContainer center={start} zoom={initial?.lat ? 16 : 12} className="h-full w-full" scrollWheelZoom={interactive} dragging={interactive} doubleClickZoom={interactive}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onPick={pick} enabled={interactive} />
          <Marker
            position={point}
            icon={pinIcon}
            draggable={interactive}
            eventHandlers={{
              dragend: (e) => {
                const ll = e.target.getLatLng();
                pick([ll.lat, ll.lng]);
              },
            }}
          />
        </MapContainer>
        {interactive && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
            <MapPin size={30} className="fill-gw-danger text-gw-danger drop-shadow" />
          </div>
        )}
      </div>
      {interactive && (
        <div className="flex items-center justify-between gap-3 border-t border-gw-border bg-gw-surface px-4 py-3">
          <div className="min-w-0 text-sm">
            {loading ? (
              <span className="flex items-center gap-2 text-gw-muted"><Loader2 size={14} className="animate-spin" /> Locating…</span>
            ) : geo ? (
              <>
                <div className="truncate font-semibold text-gw-navy">{geo.name}</div>
                <div className="truncate text-xs text-gw-muted">{geo.address}</div>
              </>
            ) : (
              <span className="text-gw-muted">Tap the map or drag the pin</span>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            {onCancel && <Button variant="outline" onClick={onCancel}>Cancel</Button>}
            <Button onClick={confirm} disabled={loading}>{confirmLabel}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
