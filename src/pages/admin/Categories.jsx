import React, { useEffect, useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, subscribeCategories } from "../../data/categories";
import CategoryIcon from "../../components/ui/CategoryIcon";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import Toggle from "../../components/ui/Toggle";

const ICONS = ["shirt", "scissors", "wrench", "zap", "sparkles", "hammer", "snowflake", "droplets", "cog", "footprints", "layers", "chef-hat", "paintbrush", "smartphone"];
const RATE_UNITS = ["per task", "per visit", "per hour", "per sq ft"];

export default function AdminCategories() {
  const { addCategory, updateCategory, toggleCategory, workers, logModeration } = useApp();
  const [, force] = useState(0);
  const [editing, setEditing] = useState(null); // null | {} | category
  const [form, setForm] = useState({ name: "", description: "", icon: "sparkles", rateUnit: "per task", services: "", active: true });

  useEffect(() => subscribeCategories(() => force((n) => n + 1)), []);

  const openAdd = () => {
    setForm({ name: "", description: "", icon: "sparkles", rateUnit: "per task", services: "", active: true });
    setEditing({});
  };
  const openEdit = (c) => {
    setForm({
      name: c.name,
      description: c.description || "",
      icon: c.icon || "sparkles",
      rateUnit: c.rateUnit || "per task",
      services: (c.services || []).join("\n"),
      active: c.active !== false,
    });
    setEditing(c);
  };

  const save = () => {
    if (!form.name.trim()) return;
    const services = form.services.split("\n").map((s) => s.trim()).filter(Boolean);
    if (editing && editing.id) {
      updateCategory(editing.id, {
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        rateUnit: form.rateUnit,
        services,
        active: form.active,
      });
      logModeration({ actor: "admin", action: "category-updated", targetId: editing.id, detail: form.name });
    } else {
      const id = addCategory({
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        rateUnit: form.rateUnit,
        services,
        active: form.active,
      });
      logModeration({ actor: "admin", action: "category-added", targetId: id, detail: form.name });
    }
    setEditing(null);
  };

  const workerCount = (id) => workers.filter((w) => w.categories.includes(id)).length;

  return (
    <PageShell>
      <PageHeader
        title="Category management"
        subtitle="The 14-category catalogue is data-driven. Changes here affect customer discovery immediately."
        actions={<Button onClick={openAdd}><Plus size={16} /> Add category</Button>}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => {
          const disabled = c.active === false;
          return (
            <Card key={c.id} className={disabled ? "opacity-60" : ""}>
              <div className="flex items-start justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gw-peach text-gw-primary">
                  <CategoryIcon icon={c.icon} size={20} />
                </span>
                <div className="flex items-center gap-2">
                  {disabled && <Badge tone="gray">disabled</Badge>}
                  <Badge tone="primary">{c.rateUnit}</Badge>
                </div>
              </div>
              <h3 className="mt-3 font-semibold text-gw-text">{c.name}</h3>
              <p className="mt-1 line-clamp-2 text-xs text-gw-muted">{c.description || c.services.join(" · ")}</p>
              <div className="mt-2 text-xs text-gw-muted">
                {c.services.length} services · {workerCount(c.id)} workers · id: <code>{c.id}</code>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <Toggle checked={!disabled} onChange={() => toggleCategory(c.id)} label={`Enable ${c.name}`} />
                <div className="flex gap-1">
                  <button onClick={() => openEdit(c)} className="rounded-btn p-2 text-gw-muted hover:bg-slate-100" aria-label={`Edit ${c.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => { toggleCategory(c.id); }} className="rounded-btn p-2 text-gw-muted hover:bg-slate-100" aria-label={disabled ? `Enable ${c.name}` : `Disable ${c.name}`} title={disabled ? "Enable" : "Disable"}>
                    <Power size={15} />
                  </button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.name}` : "Add category"} className="max-w-xl">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category name" required className="sm:col-span-2">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. AC technicians" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description shown on the categories page" />
          </Field>
          <Field label="Icon">
            <Select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
              {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
            </Select>
          </Field>
          <Field label="Default rate unit">
            <Select value={form.rateUnit} onChange={(e) => setForm({ ...form, rateUnit: e.target.value })}>
              {RATE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
          <Field label="Services" hint="One service per line" className="sm:col-span-2">
            <Textarea rows={4} value={form.services} onChange={(e) => setForm({ ...form, services: e.target.value })} placeholder={"Regular ironing\nSteam ironing"} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-gw-text sm:col-span-2">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-gw-primary" />
            Active (visible to customers)
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          <Button onClick={save} disabled={!form.name.trim()}>Save category</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
