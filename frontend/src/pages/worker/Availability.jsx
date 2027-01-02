import React, { useEffect, useState } from "react";
import { useApp } from "../../store/AppContext";
import { workersApi } from "../../lib/api";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import { cx } from "../../components/ui/cx";

const STATES = [
  { id: "online", label: "Online", desc: "Visible & bookable now", tone: "green" },
  { id: "busy", label: "Busy", desc: "Visible but on a job", tone: "amber" },
  { id: "offline", label: "Offline", desc: "Hidden from discovery", tone: "gray" },
];
const DAYS = [
  { id: "mon", label: "Mon" }, { id: "tue", label: "Tue" }, { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" }, { id: "fri", label: "Fri" }, { id: "sat", label: "Sat" }, { id: "sun", label: "Sun" },
];

export default function Availability() {
  const { getWorker, setWorkerAvailability, updateWorker, myWorkerId, isApiWorker, apiWorkerProfile, apiWorkerStatus, refreshWorker } = useApp();
  const worker = getWorker(myWorkerId);
  const avail = apiWorkerProfile?.availability || {};
  const [status, setStatus] = useState(avail.status || "online");
  const [days, setDays] = useState(avail.days || DAYS.map((d) => d.id));
  const [hours, setHours] = useState({ start: avail.start || "09:00", end: avail.end || "18:00" });
  const [note, setNote] = useState(avail.note || "");
  const [radius, setRadius] = useState(worker?.radiusKm ?? 4);
  const [unavailable, setUnavailable] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (apiWorkerProfile?.availability) {
      const a = apiWorkerProfile.availability;
      setStatus(a.status || "online");
      setDays(a.days || DAYS.map((d) => d.id));
      setHours({ start: a.start || "09:00", end: a.end || "18:00" });
      setNote(a.note || "");
    }
  }, [apiWorkerProfile?.availability]);

  // ---------- API worker ----------
  if (isApiWorker) {
    if (apiWorkerStatus === "loading" || apiWorkerStatus === "idle") {
      return <PageShell><PageHeader title="Availability" /><p className="mt-6 text-sm text-gw-muted">Loading…</p></PageShell>;
    }
    if (!apiWorkerProfile) {
      return <PageShell><PageHeader title="Availability" /><EmptyState title="No worker profile" message="Create your worker profile first." /></PageShell>;
    }
    const save = async () => {
      setBusy(true); setError(null); setSaved(false);
      try {
        await workersApi.updateProfile({
          availability: {
            status,
            days,
            start: hours.start,
            end: hours.end,
            note: note.trim() || null,
          },
        });
        await refreshWorker();
        setSaved(true); setTimeout(() => setSaved(false), 2000);
      } catch (e) { setError(e.message); }
      finally { setBusy(false); }
    };
    const toggleDay = (d) => setDays((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);
    return (
      <PageShell>
        <PageHeader title="Availability" subtitle="Control when customers can find and book you. Saved to your worker profile." />
        {error && <p className="mt-4 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <h2 className="text-base font-semibold text-gw-text">Current status</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {STATES.map((s) => (
                <button key={s.id} onClick={() => setStatus(s.id)}
                  className={cx("rounded-card border p-4 text-left transition-colors", status === s.id ? "border-gw-primary bg-gw-peach" : "border-gw-border hover:border-gw-primary/50")}>
                  <Badge tone={s.tone}>{s.label}</Badge>
                  <p className="mt-2 text-xs text-gw-muted">{s.desc}</p>
                </button>
              ))}
            </div>
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-gw-text">Working days</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {DAYS.map((d) => (
                  <button key={d.id} onClick={() => toggleDay(d.id)}
                    className={cx("rounded-btn border px-3 py-1.5 text-xs font-medium", days.includes(d.id) ? "border-gw-primary bg-gw-peach text-gw-primary" : "border-gw-border text-gw-muted hover:border-gw-primary/50")}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-gw-text">Status note</h3>
              <Input className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. On leave 20–22 Dec" />
              <p className="mt-1 text-xs text-gw-muted">Shown to customers as a note on your profile.</p>
            </div>
          </Card>
          <div className="space-y-4">
            <Card>
              <h3 className="text-sm font-semibold text-gw-text">Working hours</h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Start"><Input type="time" value={hours.start} onChange={(e) => setHours({ ...hours, start: e.target.value })} /></Field>
                <Field label="End"><Input type="time" value={hours.end} onChange={(e) => setHours({ ...hours, end: e.target.value })} /></Field>
              </div>
              <Button className="mt-4 w-full" onClick={save} disabled={busy}>{busy ? "Saving…" : saved ? "Saved ✓" : "Save availability"}</Button>
            </Card>
          </div>
        </div>
      </PageShell>
    );
  }

  // ---------- demo path (unchanged) ----------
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
