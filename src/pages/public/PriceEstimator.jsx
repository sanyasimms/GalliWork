import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { Calculator, Info, MapPin } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Field from "../../components/ui/Field";
import Select from "../../components/ui/Select";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";

const SERVICE_PRICES = {
  ironing: 150, tailors: 250, plumbers: 300, electricians: 350, maids: 200,
  carpenters: 280, act: 450, ro: 400, appliance: 500, cobblers: 120,
  laundry: 180, cooks: 350, painters: 600, mobile: 350,
};

const EXTRA_RATES = { "per visit": 0, "per task": 0, "per hour": 120, "per sq ft": 8 };

export default function PriceEstimator() {
  const { workers, activeLocality } = useApp();
  const [categoryId, setCategoryId] = useState("ironing");
  const [service, setService] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [visits, setVisits] = useState(1);
  const [unit, setUnit] = useState("per task");
  const [extras, setExtras] = useState(0);

  const category = getCategory(categoryId);
  const services = category ? category.services : [];

  const estimate = useMemo(() => {
    const base = SERVICE_PRICES[categoryId] || 200;
    const qty = Math.max(1, quantity || 1);
    const v = Math.max(1, visits || 1);
    const extraRate = EXTRA_RATES[unit] ?? 0;
    const extraCost = extraRate > 0 ? extraRate * qty * v : 0;
    const subtotal = base * qty * v + extraCost + (extras || 0);
    return { base, qty, v, extraCost, subtotal, low: Math.round(subtotal * 0.85), high: Math.round(subtotal * 1.25) };
  }, [categoryId, quantity, visits, unit, extras]);

  const nearbyCount = useMemo(
    () => workers.filter((w) => w.categories.includes(categoryId)).length,
    [workers, categoryId]
  );

  return (
    <PageShell>
      <PageHeader
        title="Price estimator"
        subtitle="Get a realistic estimate before you book. Estimates are indicative — final charges are agreed with the worker."
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="text-base font-semibold text-gw-text">What do you need?</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setService(""); }}>
                {CATEGORIES.filter((c) => c.active !== false).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Service">
              <Select value={service} onChange={(e) => setService(e.target.value)}>
                <option value="">Any service in this category</option>
                {services.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Quantity" hint="Items, hours or visits depending on the job">
              <Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
            </Field>
            <Field label="Number of visits">
              <Input type="number" min="1" value={visits} onChange={(e) => setVisits(Number(e.target.value))} />
            </Field>
            <Field label="Pricing unit">
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="per task">Per task</option>
                <option value="per visit">Per visit</option>
                <option value="per hour">Per hour</option>
                <option value="per sq ft">Per sq ft</option>
              </Select>
            </Field>
            <Field label="Additional work (₹)" hint="Extra materials, parts or travel">
              <Input type="number" min="0" value={extras} onChange={(e) => setExtras(Number(e.target.value))} />
            </Field>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center gap-2">
            <Calculator size={18} className="text-gw-primary" />
            <h2 className="text-base font-semibold text-gw-text">Estimate</h2>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-gw-muted">
              <span>Base rate ({category ? category.name : "—"})</span>
              <span>₹{estimate.base}</span>
            </div>
            <div className="flex justify-between text-gw-muted">
              <span>Quantity × visits</span>
              <span>{estimate.qty} × {estimate.v}</span>
            </div>
            {estimate.extraCost > 0 && (
              <div className="flex justify-between text-gw-muted">
                <span>Per-{unit.split(" ")[1]} surcharge</span>
                <span>₹{estimate.extraCost}</span>
              </div>
            )}
            {extras > 0 && (
              <div className="flex justify-between text-gw-muted">
                <span>Additional work</span>
                <span>₹{extras}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gw-border pt-2 text-base font-bold text-gw-text">
              <span>Estimated total</span>
              <span>₹{estimate.subtotal}</span>
            </div>
            <div className="rounded-btn bg-gw-peach p-3 text-xs text-gw-muted">
              Typical range: <span className="font-semibold text-gw-text">₹{estimate.low} – ₹{estimate.high}</span>.
              Workers in your area quote their own rates — check profiles before booking.
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-gw-muted">
            <MapPin size={13} /> {nearbyCount} {category ? category.name.toLowerCase() : ""} worker{nearbyCount === 1 ? "" : "s"} listed
            {activeLocality ? " in your area" : ""}.
          </div>
          <Link to={`/discover?category=${categoryId}`} className="mt-4 block">
            <Button className="w-full">Find {category ? category.name.toLowerCase() : "workers"}</Button>
          </Link>
        </Card>
      </div>

      <Card className="mt-6">
        <div className="flex items-start gap-2 text-sm text-gw-muted">
          <Info size={16} className="mt-0.5 shrink-0 text-gw-info" />
          <p>
            This estimator uses typical neighbourhood rates for each category and is only a guide.
            The final charge is always confirmed by the worker before work begins. GalliWork charges
            zero commission — you pay the worker directly via UPI or cash.
          </p>
        </div>
      </Card>
    </PageShell>
  );
}
