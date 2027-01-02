import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { Pause, Play, SkipForward, XCircle, Plus } from "lucide-react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Select from "../../components/ui/Select";
import Input from "../../components/ui/Input";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../components/BookingBits";

const SCHEDULES = [
  { id: "every 2 days", label: "Every 2 days" },
  { id: "every 3 days", label: "Every 3 days" },
  { id: "weekly", label: "Weekly" },
];

const STATUS_TONE = { active: "green", paused: "amber", cancelled: "gray" };

export default function Subscriptions() {
  const {
    subscriptions, workers, getWorker, addSubscription,
    toggleSubscriptionPause, setSubscriptionStatus, skipNextSubscription,
    myCustomerId, currentUser, apiUser,
  } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ workerId: "", service: "", schedule: "every 2 days", preferredTime: "Morning", note: "" });
  const [error, setError] = useState("");

  const mine = useMemo(
    () => subscriptions.filter((s) => s.customerId === myCustomerId),
    [subscriptions]
  );

  const eligibleWorkers = workers;

  const submit = () => {
    if (!form.workerId || !form.service) {
      setError("Choose a worker and service.");
      return;
    }
    const worker = getWorker(form.workerId);
    addSubscription({
      customer: currentUser.name,
      customerId: myCustomerId,
      workerId: form.workerId,
      service: form.service,
      schedule: form.schedule,
      startDate: new Date().toISOString().slice(0, 10),
      preferredTime: form.preferredTime,
      note: form.note || null,
      categoryId: worker ? worker.categories[0] : null,
    });
    setOpen(false);
    setForm({ workerId: "", service: "", schedule: "every 2 days", preferredTime: "Morning", note: "" });
    setError("");
  };

  // Recurring subscriptions are not backed by the API yet — honest
  // coming-soon state for real accounts instead of mock records.
  if (apiUser) {
    return (
      <PageShell>
        <PageHeader title="Recurring subscriptions" subtitle="Repeat bookings on a schedule" />
        <Card className="mt-6 max-w-lg p-6">
          <h2 className="text-base font-semibold text-gw-text">Coming soon</h2>
          <p className="mt-2 text-sm text-gw-muted">
            Recurring subscription bookings aren't available yet. Once launched, you'll be able to
            schedule repeat services with your favourite workers and manage them from here.
          </p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        title="Recurring subscriptions"
        subtitle="Repeat services on a schedule — every 2 days, every 3 days or weekly. Pause, resume, skip or cancel anytime."
        actions={<Button onClick={() => setOpen(true)}><Plus size={16} /> New subscription</Button>}
      />

      <div className="mt-6 space-y-4">
        {mine.length === 0 ? (
          <EmptyState title="No subscriptions" message="Set up a recurring service to have it done automatically." />
        ) : (
          mine.map((s) => {
            const worker = getWorker(s.workerId);
            return (
              <Card key={s.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gw-text">{s.service}</span>
                      <Badge tone={STATUS_TONE[s.status] || "gray"}>{s.status}</Badge>
                      {s.skipNext && <Badge tone="blue">next skipped</Badge>}
                    </div>
                    <div className="mt-1 text-sm text-gw-muted">
                      {s.schedule} · {s.preferredTime}
                      {worker && ` · ${worker.name}`}
                    </div>
                    <div className="mt-0.5 text-xs text-gw-muted">
                      {s.nextRun ? `Next run: ${formatDateTime(s.nextRun)}` : "No upcoming run"}
                      {s.note && ` · ${s.note}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {s.status === "active" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => toggleSubscriptionPause(s.id)}>
                          <Pause size={14} /> Pause
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => skipNextSubscription(s.id)}>
                          <SkipForward size={14} /> Skip next
                        </Button>
                      </>
                    )}
                    {s.status === "paused" && (
                      <Button size="sm" onClick={() => toggleSubscriptionPause(s.id)}>
                        <Play size={14} /> Resume
                      </Button>
                    )}
                    {s.status !== "cancelled" && (
                      <Button size="sm" variant="danger" onClick={() => setSubscriptionStatus(s.id, "cancelled")}>
                        <XCircle size={14} /> Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New subscription">
        <div className="space-y-4">
          <Field label="Worker" required>
            <Select value={form.workerId} onChange={(e) => {
              const w = getWorker(e.target.value);
              setForm((f) => ({ ...f, workerId: e.target.value, service: w ? w.services[0] || "" : "" }));
            }}>
              <option value="">Select a worker…</option>
              {eligibleWorkers.map((w) => <option key={w.id} value={w.id}>{w.name} · ₹{w.rate}/{w.rateUnit}</option>)}
            </Select>
          </Field>
          <Field label="Service" required>
            <Select value={form.service} onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))} disabled={!form.workerId}>
              <option value="">Select a service…</option>
              {(getWorker(form.workerId)?.services || []).map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Schedule" required>
              <Select value={form.schedule} onChange={(e) => setForm((f) => ({ ...f, schedule: e.target.value }))}>
                {SCHEDULES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>
            </Field>
            <Field label="Preferred time">
              <Select value={form.preferredTime} onChange={(e) => setForm((f) => ({ ...f, preferredTime: e.target.value }))}>
                {["Morning", "Afternoon", "Evening"].map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Note for the worker">
            <Input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="e.g. 2 shirts per cycle" />
          </Field>
          {error && <p className="text-sm text-gw-danger">{error}</p>}
          <p className="text-xs text-gw-muted">
            Each run creates a booking automatically (mock scheduler). You can pause, skip or cancel anytime —
            payments stay direct between you and the worker.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit}>Create subscription</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
