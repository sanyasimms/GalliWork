import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { Siren, ShieldAlert, Phone } from "lucide-react";
import { useApp, DEMO_USERS } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import EmptyState from "../../components/ui/EmptyState";
import WorkerCard from "../../components/WorkerCard";

const EMERGENCY_CATEGORIES = ["plumbers", "electricians", "act", "appliance"];

export default function Emergency() {
  const { workers, activeLocality, addBooking } = useApp();
  const [categoryId, setCategoryId] = useState("plumbers");
  const [description, setDescription] = useState("");
  const [sent, setSent] = useState(null);

  const nearby = useMemo(
    () =>
      workers
        .filter((w) => w.categories.includes(categoryId) && w.availability === "online")
        .sort((a, b) => a.distanceKm - b.distanceKm),
    [workers, categoryId]
  );

  const cat = getCategory(categoryId);

  const sendRequest = (worker) => {
    const b = addBooking({
      customer: DEMO_USERS.customer.name,
      customerId: DEMO_USERS.customer.id,
      workerId: worker.id,
      categoryId,
      service: `${cat.name} — urgent` ,
      type: "emergency",
      status: "pending",
      date: new Date().toISOString().slice(0, 10),
      timeSlot: "ASAP",
      price: worker.rate,
      microTask: null,
      scheduled: { description: description || "Emergency request — urgent assistance needed." },
      notes: "EMERGENCY booking — priority handling requested.",
      urgent: true,
      location: worker.location,
    });
    setSent(b);
  };

  return (
    <PageShell>
      <PageHeader
        title="Emergency services"
        subtitle="Urgent help for plumbing, electrical, AC and appliance issues. Requests are sent to nearby online workers as priority."
      />

      <Card className="mt-6 border-amber-200 bg-amber-50/70">
        <div className="flex items-start gap-3">
          <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="text-sm text-amber-900">
            <span className="font-semibold">Important:</span> GalliWork cannot guarantee emergency response times.
            For life-threatening situations, fires or medical emergencies, call your local emergency services
            (112 in India) immediately. Emergency visiting charges may apply and are agreed with the worker.
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <h2 className="flex items-center gap-2 text-base font-semibold text-gw-text">
            <Siren size={17} className="text-gw-danger" /> Send urgent request
          </h2>
          <div className="mt-4 space-y-4">
            <Field label="Problem category" required>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {EMERGENCY_CATEGORIES.map((id) => (
                  <option key={id} value={id}>{getCategory(id).name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Describe the emergency">
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Main switch has tripped twice; bedroom AC is leaking water…"
              />
            </Field>
            {sent && (
              <div className="rounded-btn bg-emerald-50 p-3 text-sm text-emerald-800">
                Request <span className="font-semibold">{sent.id}</span> sent to {sent.workerId}. The worker will respond shortly — track it under{" "}
                <Link to="/customer/bookings" className="font-medium underline">your bookings</Link>.
              </div>
            )}
            <p className="text-xs text-gw-muted">
              Priority requests are marked urgent and notified immediately. Response time depends on worker availability — it is not guaranteed.
            </p>
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-gw-text">
              Online {cat ? cat.name.toLowerCase() : ""} near you
            </h2>
            <Badge tone="green">{nearby.length} available</Badge>
          </div>
          {nearby.length === 0 ? (
            <EmptyState
              title="No online workers right now"
              message="Try another category, or book a scheduled visit for the earliest slot."
              action={<Link to="/discover"><Button variant="outline">Browse all workers</Button></Link>}
            />
          ) : (
            nearby.map((w) => (
              <WorkerCard
                key={w.id}
                worker={w}
                action={
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-gw-muted">
                      <Phone size={12} className="mr-1 inline" />
                      Emergency visit ~₹{w.rate}+ · response not guaranteed
                    </span>
                    <Button size="sm" variant="danger" onClick={() => sendRequest(w)}>
                      Send urgent request
                    </Button>
                  </div>
                }
              />
            ))
          )}
        </div>
      </div>
    </PageShell>
  );
}
