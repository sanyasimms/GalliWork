import React, { useState } from "react";
import { Link } from "react-router";
import { MapPin, Camera, Navigation } from "lucide-react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Toggle from "../../components/ui/Toggle";
import Badge from "../../components/ui/Badge";
import LocationPickerMap from "../../components/LocationPickerMap";

export default function PinSpot() {
  const { getWorker, updateWorker, myWorkerId, isApiWorker } = useApp();
  const worker = getWorker(myWorkerId);
  const [form, setForm] = useState({
    available: worker?.pin?.available ?? false,
    landmark: worker?.pin?.landmark || "",
    shopName: worker?.shop?.name || "",
  });
  const [point, setPoint] = useState(
    worker?.lat ? { lat: worker.lat, lng: worker.lng, name: worker.pin?.landmark || "", address: "" } : null
  );
  const [saved, setSaved] = useState(false);

  // Public spot pinning is handled by real work locations (Profile →
  // Work locations: coordinates + "public" toggle). No separate mock pin.
  if (isApiWorker) {
    return (
      <PageShell>
        <PageHeader title="Pin My Spot" subtitle="Share your shop or service location with customers." />
        <Card className="mt-6 max-w-lg p-6">
          <h2 className="text-base font-semibold text-gw-text">Manage via work locations</h2>
          <p className="mt-2 text-sm text-gw-muted">
            Your public spot is one of your work locations. Open your profile, edit a location, set its
            coordinates and mark it <strong>public</strong> — only then can customers see it.
          </p>
          <Link to="/partner/profile" className="mt-4 inline-block"><Button>Go to profile</Button></Link>
        </Card>
      </PageShell>
    );
  }

  if (!worker) return null;

  const save = () => {
    updateWorker(worker.id, {
      ...(point ? { lat: point.lat, lng: point.lng } : {}),
      pin: {
        available: form.available,
        landmark: form.landmark || point?.address || point?.name || "",
        ...(point ? { lat: point.lat, lng: point.lng } : {}),
      },
      shop: form.shopName
        ? { name: form.shopName, landmark: form.landmark }
        : worker.shop,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <PageShell>
      <PageHeader
        title="Pin My Spot"
        subtitle="Share your shop, stall or service location with customers. You control visibility."
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
                <Navigation size={17} className="text-gw-primary" /> Location pin
              </h2>
              <p className="mt-1 text-sm text-gw-muted">
                {form.available
                  ? "Your approximate location is visible to customers while a booking is active."
                  : "Your location pin is hidden. Enable it so customers can find your stall."}
              </p>
            </div>
            <Toggle checked={form.available} onChange={(v) => setForm({ ...form, available: v })} label="Share location pin" />
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Shop / stall name">
              <Input value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} placeholder="e.g. Sharma Electricals" />
            </Field>
            <Field label="Landmark description">
              <Input value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} placeholder="e.g. Near City Hospital, blue gate" />
            </Field>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block text-sm font-medium text-gw-text">Pick your spot on the map</label>
            <div className="h-72 overflow-hidden rounded-card border border-gw-border">
              <LocationPickerMap
                initial={point || undefined}
                confirmLabel="Set my spot"
                onConfirm={(place) => {
                  setPoint(place);
                  if (!form.landmark && place.address) {
                    setForm((f) => ({ ...f, landmark: place.address.split(",").slice(0, 2).join(",") }));
                  }
                }}
              />
            </div>
            <p className="mt-1.5 text-xs text-gw-muted">
              Tap the map to drop your pin — customers see approximate distance only, never your exact address.
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Button onClick={save}>{saved ? "Saved ✓" : "Save pin"}</Button>
            <Button variant="outline"><Camera size={15} /> Upload stall photo</Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Privacy rules</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-gw-muted">
              <li>Location sharing requires your explicit consent.</li>
              <li>Live tracking only during accepted, active jobs.</li>
              <li>Tracking stops automatically on completion or cancellation.</li>
              <li>Customers see approximate distance, not your exact address.</li>
            </ul>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Current pin</h3>
            <div className="mt-2 space-y-1.5 text-sm text-gw-muted">
              <div className="flex items-center gap-1.5"><MapPin size={14} /> {worker.pin?.landmark || point?.name || "No landmark set"}</div>
              {point && <div className="text-xs">{point.lat.toFixed(4)}, {point.lng.toFixed(4)}</div>}
              <Badge tone={worker.pin?.available ? "green" : "gray"}>{worker.pin?.available ? "pin shared" : "pin hidden"}</Badge>
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
