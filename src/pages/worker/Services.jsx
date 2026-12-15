import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";
import { getCategory } from "../../data/categories";

const RATE_UNITS = ["per task", "per visit", "per hour", "per sq ft"];

export default function Services() {
  const { getWorker, updateWorker, myWorkerId } = useApp();
  const worker = getWorker(myWorkerId);
  const [newService, setNewService] = useState("");
  const [rate, setRate] = useState(worker?.rate ?? 0);
  const [rateUnit, setRateUnit] = useState(worker?.rateUnit ?? "per task");

  if (!worker) return null;

  const save = () => updateWorker(worker.id, { rate: Number(rate) || 0, rateUnit });

  const addService = () => {
    const s = newService.trim();
    if (!s || worker.services.includes(s)) return;
    updateWorker(worker.id, { services: [...worker.services, s] });
    setNewService("");
  };

  const removeService = (s) => {
    if (worker.services.length <= 1) return;
    updateWorker(worker.id, { services: worker.services.filter((x) => x !== s) });
  };

  return (
    <PageShell>
      <PageHeader title="Services & rates" subtitle="What you offer and what you charge. Rates are shown as estimates to customers." />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold text-gw-text">Your services</h2>
          <div className="mt-3 space-y-2">
            {worker.services.map((s) => (
              <div key={s} className="flex items-center justify-between rounded-btn border border-gw-border px-3 py-2.5">
                <span className="text-sm text-gw-text">{s}</span>
                <button onClick={() => removeService(s)} className="text-gw-muted hover:text-gw-danger" aria-label={`Remove ${s}`}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Input
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addService()}
              placeholder="Add a service, e.g. Ceiling fan installation"
            />
            <Button variant="outline" onClick={addService}><Plus size={16} /> Add</Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Rate card</h3>
            <div className="mt-3 space-y-4">
              <Field label="Base rate (₹)">
                <Input type="number" min="0" value={rate} onChange={(e) => setRate(e.target.value)} />
              </Field>
              <Field label="Rate unit">
                <Select value={rateUnit} onChange={(e) => setRateUnit(e.target.value)}>
                  {RATE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </Field>
              <Button className="w-full" onClick={save}>Save rates</Button>
            </div>
            <p className="mt-3 text-xs text-gw-muted">
              Zero commission: customers pay you directly via UPI or cash. You keep 100% of the agreed amount.
            </p>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Categories</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {worker.categories.map((c) => {
                const cat = getCategory(c);
                return cat ? <Badge key={c} tone="primary">{cat.name}</Badge> : null;
              })}
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
