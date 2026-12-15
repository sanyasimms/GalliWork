import React, { useState } from "react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Badge from "../../components/ui/Badge";
import { getCategory } from "../../data/categories";

export default function WorkerProfilePage() {
  const { getWorker, updateWorker, myWorkerId } = useApp();
  const worker = getWorker(myWorkerId);
  const [form, setForm] = useState({
    name: worker?.name || "",
    phone: worker?.phone || "",
    about: worker?.about || "",
    tags: (worker?.tags || []).join(", "),
  });
  const [saved, setSaved] = useState(false);

  if (!worker) return null;

  const submit = (e) => {
    e.preventDefault();
    updateWorker(worker.id, {
      name: form.name,
      phone: form.phone,
      about: form.about,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <PageShell>
      <PageHeader title="Worker profile" subtitle="Customers see this information on your public profile." />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Phone">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="About you" className="sm:col-span-2">
              <Textarea rows={3} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} />
            </Field>
            <Field label="Tags" hint="Comma-separated, e.g. Reliable, On time" className="sm:col-span-2">
              <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">{saved ? "Saved ✓" : "Save profile"}</Button>
            </div>
          </form>
        </Card>
        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Categories</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {worker.categories.map((c) => {
                const cat = getCategory(c);
                return cat ? <Badge key={c} tone="primary">{cat.name}</Badge> : null;
              })}
            </div>
            <p className="mt-3 text-xs text-gw-muted">
              Category changes go through admin review in the full product. Contact support to update categories.
            </p>
          </Card>
          <Card className="bg-slate-50">
            <p className="text-xs text-gw-muted">
              Your identity documents are private. Only your verification status is shown to customers —
              never document numbers or images.
            </p>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
