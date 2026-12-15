import React, { useState } from "react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Badge from "../../components/ui/Badge";
import { cx } from "../../components/ui/cx";

const STATES = [
  { id: "online", label: "Online", desc: "Visible & bookable now", tone: "green" },
  { id: "busy", label: "Busy", desc: "Visible but on a job", tone: "amber" },
  { id: "offline", label: "Offline", desc: "Hidden from discovery", tone: "gray" },
];

export default function Availability() {
  const { getWorker, setWorkerAvailability, updateWorker, myWorkerId } = useApp();
  const worker = getWorker(myWorkerId);
  const [hours, setHours] = useState({ start: worker?.hours?.start || "09:00", end: worker?.hours?.end || "18:00" });
  const [radius, setRadius] = useState(worker?.radiusKm ?? 4);
  const [unavailable, setUnavailable] = useState("");
  const [saved, setSaved] = useState(false);

  if (!worker) return null;

  const saveHours = () => {
    updateWorker(worker.id, { hours, radiusKm: Number(radius) || 4 });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <PageShell>
      <PageHeader title="Availability" subtitle="Control when customers can find and book you." />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold text-gw-text">Current status</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {STATES.map((s) => (
              <button
                key={s.id}
                onClick={() => setWorkerAvailability(worker.id, s.id)}
                className={cx(
                  "rounded-card border p-4 text-left transition-colors",
                  worker.availability === s.id ? "border-gw-primary bg-gw-peach" : "border-gw-border hover:border-gw-primary/50"
                )}
              >
                <Badge tone={s.tone}>{s.label}</Badge>
                <p className="mt-2 text-xs text-gw-muted">{s.desc}</p>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-gw-muted">
            Customers can filter discovery by availability. Offline workers still receive scheduled booking requests.
          </p>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Working hours</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="Start">
                <Input type="time" value={hours.start} onChange={(e) => setHours({ ...hours, start: e.target.value })} />
              </Field>
              <Field label="End">
                <Input type="time" value={hours.end} onChange={(e) => setHours({ ...hours, end: e.target.value })} />
              </Field>
            </div>
            <Field label="Service radius (km)" className="mt-3">
              <Input type="number" min="1" max="10" value={radius} onChange={(e) => setRadius(e.target.value)} />
            </Field>
            <Button className="mt-4 w-full" onClick={saveHours}>{saved ? "Saved ✓" : "Save hours"}</Button>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Temporary unavailability</h3>
            <Input
              className="mt-3"
              value={unavailable}
              onChange={(e) => setUnavailable(e.target.value)}
              placeholder="e.g. On leave 20–22 Dec"
            />
            <Button variant="outline" className="mt-3 w-full" disabled={!unavailable.trim()}>
              Mark unavailable
            </Button>
            <p className="mt-2 text-xs text-gw-muted">Shown to customers as a note on your profile (demo).</p>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
