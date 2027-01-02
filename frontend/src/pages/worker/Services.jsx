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

// API-backed services manager for authenticated worker accounts.
function ApiServices() {
  const {
    workerServices, catalog, addWorkerServiceApi, updateWorkerServiceApi, removeWorkerServiceApi,
    apiWorkerStatus, apiWorkerError, refreshWorker,
  } = useApp();
  const [form, setForm] = useState({ service_id: "", price: "", pricing_type: "per task" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const catName = {};
  for (const c of catalog?.categories || []) catName[c._uuid] = c.name;
  const svcCat = {};
  for (const s of catalog?.services || []) svcCat[s.id] = s.category_id;
  const taken = new Set(workerServices.map((s) => s.service_id));
  const available = (catalog?.services || []).filter((s) => s.is_active !== false && !taken.has(s.id));

  const add = async () => {
    if (!form.service_id || !form.price || Number(form.price) <= 0) { setErr("Pick a service and enter a price."); return; }
    setBusy(true); setErr("");
    try {
      await addWorkerServiceApi({ service_id: form.service_id, price: Number(form.price), pricing_type: form.pricing_type, is_available: true });
      setForm({ service_id: "", price: "", pricing_type: "per task" });
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const saveRow = async (s, patch) => {
    try { await updateWorkerServiceApi(s.id, patch); } catch (e) { setErr(e.message); }
  };

  if (apiWorkerStatus === "loading") return <PageShell><p className="mt-6 text-sm text-gw-muted">Loading your services…</p></PageShell>;
  if (apiWorkerStatus === "error") return <PageShell><p className="mt-6 text-sm text-gw-danger">{apiWorkerError}</p><Button className="mt-3" variant="outline" onClick={refreshWorker}>Retry</Button></PageShell>;

  return (
    <PageShell>
      <PageHeader title="Services & rates" subtitle="What you offer and what you charge. Prices come from your account, not estimates." />
      {err && <p className="mt-3 text-sm font-medium text-gw-danger">{err}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold text-gw-text">Your services ({workerServices.length})</h2>
          <div className="mt-3 space-y-2">
            {workerServices.length === 0 && <p className="text-sm text-gw-muted">No services yet — add one below.</p>}
            {workerServices.map((s) => (
              <div key={s.id} className={`flex flex-wrap items-center gap-2 rounded-btn border px-3 py-2.5 ${s.is_available ? "border-gw-border" : "border-gw-border opacity-60"}`}>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-gw-text">{s.serviceName}</span>
                  <span className="ml-2 text-xs text-gw-muted">{catName[svcCat[s.service_id]] || ""}</span>
                </div>
                <Input type="number" min="1" defaultValue={s.price} className="w-24" aria-label="Price"
                  onBlur={(e) => { const v = Number(e.target.value); if (v > 0 && v !== s.price) saveRow(s, { price: v }); }} />
                <Select value={s.pricing_type} className="w-32" aria-label="Pricing type"
                  onChange={(e) => saveRow(s, { pricing_type: e.target.value })}>
                  {RATE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
                <label className="flex items-center gap-1 text-xs text-gw-muted">
                  <input type="checkbox" checked={s.is_available !== false} onChange={(e) => saveRow(s, { is_available: e.target.checked })} className="h-4 w-4 accent-gw-primary" />
                  Available
                </label>
                <button onClick={async () => { try { await removeWorkerServiceApi(s.id); } catch (e) { setErr(e.message); } }} className="text-gw-muted hover:text-gw-danger" aria-label={`Remove ${s.serviceName}`}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-btn border border-dashed border-gw-border p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gw-muted">Add a service</p>
            <div className="flex flex-wrap gap-2">
              <Select value={form.service_id} onChange={(e) => setForm({ ...form, service_id: e.target.value })} className="min-w-48 flex-1">
                <option value="">Choose a service…</option>
                {available.map((s) => <option key={s.id} value={s.id}>{s.name} ({catName[s.category_id] || ""})</option>)}
              </Select>
              <Input type="number" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price ₹" className="w-28" />
              <Select value={form.pricing_type} onChange={(e) => setForm({ ...form, pricing_type: e.target.value })} className="w-32">
                {RATE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
              <Button onClick={add} disabled={busy}>{busy ? "Adding…" : "Add"}</Button>
            </div>
          </div>
        </Card>
        <Card className="bg-slate-50">
          <p className="text-xs text-gw-muted">
            Zero commission: customers pay you directly via UPI or cash. You keep 100% of the agreed amount.
            Toggle "Available" off to pause a service without deleting it.
          </p>
        </Card>
      </div>
    </PageShell>
  );
}

export default function Services() {
  const { getWorker, updateWorker, myWorkerId, isApiWorker } = useApp();
  const worker = getWorker(myWorkerId);
  const [newService, setNewService] = useState("");
  const [rate, setRate] = useState(worker?.rate ?? 0);
  const [rateUnit, setRateUnit] = useState(worker?.rateUnit ?? "per task");

  if (isApiWorker) return <ApiServices />;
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
