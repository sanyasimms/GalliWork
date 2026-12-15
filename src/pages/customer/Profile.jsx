import React, { useState } from "react";
import { useApp, DEMO_USERS } from "../../store/AppContext";
import { LOCALITIES } from "../../data/localities";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";

export default function CustomerProfile() {
  const { currentUser, profile, setProfile, activeLocality, locations } = useApp();
  const [form, setForm] = useState({
    name: profile?.name || currentUser.name,
    phone: profile?.phone || currentUser.phone,
    locality: profile?.locality || activeLocality,
    flat: profile?.flat || "",
    notes: profile?.notes || "",
  });
  const [saved, setSaved] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    setProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <PageShell>
      <PageHeader title="Profile" subtitle="Your account details and default service location." />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Phone" hint="OTP login arrives in a later phase; this is your contact number.">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="Locality / accommodation">
              <Select value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })}>
                {LOCALITIES.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.type}</option>)}
              </Select>
            </Field>
            <Field label="Flat / room / PG details">
              <Input value={form.flat} onChange={(e) => setForm({ ...form, flat: e.target.value })} placeholder="e.g. Flat 302, Tower B" />
            </Field>
            <Field label="Delivery / access notes" className="sm:col-span-2">
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Gate code, landmark, pickup instructions…" />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">{saved ? "Saved ✓" : "Save profile"}</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Account</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-gw-muted">Role</dt><dd className="font-medium">Customer</dd></div>
              <div className="flex justify-between"><dt className="text-gw-muted">Member since</dt><dd className="font-medium">2026</dd></div>
              <div className="flex justify-between"><dt className="text-gw-muted">Saved places</dt><dd className="font-medium">{locations.length}</dd></div>
            </dl>
          </Card>
          <Card className="bg-slate-50">
            <p className="text-xs text-gw-muted">
              Payments are always made directly to workers via UPI or cash. GalliWork records
              payment status but never holds your funds.
            </p>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
