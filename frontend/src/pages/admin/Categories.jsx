import React, { useEffect, useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { catalogApi } from "../../lib/api";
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

// ---------- API (real) path — backend categories + services CRUD ----------
function AdminCategoriesApi({ apiUser, catalogRefresh }) {
  const [cats, setCats] = useState(null);
  const [svcs, setSvcs] = useState([]);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null | "new" | category
  const [svcFor, setSvcFor] = useState(null);   // category whose services are managed
  const [form, setForm] = useState({ name: "", slug: "", description: "", icon: "sparkles", is_active: true });
  const [svcForm, setSvcForm] = useState({ name: "", description: "", is_active: true });
  const [editingSvc, setEditingSvc] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const [c, s] = await Promise.all([catalogApi.categories(), catalogApi.services("?limit=500")]);
      setCats(c);
      setSvcs(s);
      catalogRefresh?.();
    } catch (e) { setError(e.message); setCats([]); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const svcCount = (catId) => svcs.filter((s) => s.category_id === catId && s.is_active).length;

  const openAdd = () => { setForm({ name: "", slug: "", description: "", icon: "sparkles", is_active: true }); setEditing("new"); };
  const openEdit = (c) => { setForm({ name: c.name, slug: c.slug, description: c.description || "", icon: c.icon || "sparkles", is_active: c.is_active }); setEditing(c); };

  const saveCategory = async () => {
    if (!form.name.trim()) return;
    setBusy(true); setError(null);
    try {
      const body = { name: form.name.trim(), slug: form.slug.trim() || slugify(form.name), description: form.description.trim() || null, icon: form.icon, is_active: form.is_active };
      if (editing === "new") await catalogApi.createCategory(body);
      else await catalogApi.updateCategory(editing.id, body);
      setEditing(null); await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const toggleCategory = async (c) => {
    try { await catalogApi.updateCategory(c.id, { is_active: !c.is_active }); await load(); }
    catch (e) { setError(e.message); }
  };

  const catServices = svcFor ? svcs.filter((s) => s.category_id === svcFor.id) : [];

  const saveService = async () => {
    if (!svcForm.name.trim() || !svcFor) return;
    setBusy(true); setError(null);
    try {
      if (editingSvc) {
        await catalogApi.updateService(editingSvc.id, { name: svcForm.name.trim(), description: svcForm.description.trim() || null, is_active: svcForm.is_active });
      } else {
        await catalogApi.createService({ category_id: svcFor.id, name: svcForm.name.trim(), description: svcForm.description.trim() || null, is_active: svcForm.is_active });
      }
      setEditingSvc(null); setSvcForm({ name: "", description: "", is_active: true }); await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const toggleService = async (s) => {
    try { await catalogApi.updateService(s.id, { is_active: !s.is_active }); await load(); }
    catch (e) { setError(e.message); }
  };

  if (!apiUser || apiUser.role !== "admin") return null;

  return (
    <PageShell>
      <PageHeader
        title="Category management"
        subtitle="Live catalogue — changes apply to customer discovery immediately. Services are managed per category."
        actions={<Button onClick={openAdd}><Plus size={16} /> Add category</Button>}
      />
      {error && <p className="mt-4 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {cats === null ? (
        <p className="mt-6 text-sm text-gw-muted">Loading catalogue…</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((c) => {
            const disabled = !c.is_active;
            return (
              <Card key={c.id} className={disabled ? "opacity-60" : ""}>
                <div className="flex items-start justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gw-peach text-gw-primary">
                    <CategoryIcon icon={c.icon} size={20} />
                  </span>
                  <div className="flex items-center gap-2">
                    {disabled && <Badge tone="gray">disabled</Badge>}
                    <Badge tone="primary">{c.slug}</Badge>
                  </div>
                </div>
                <h3 className="mt-3 font-semibold text-gw-text">{c.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-gw-muted">{c.description || "—"}</p>
                <div className="mt-2 text-xs text-gw-muted">
                  {svcCount(c.id)} active services
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Toggle checked={!disabled} onChange={() => toggleCategory(c)} label={`Enable ${c.name}`} />
                  <div className="flex gap-1">
                    <button onClick={() => { setSvcFor(c); setEditingSvc(null); setSvcForm({ name: "", description: "", is_active: true }); }} className="rounded-btn px-2 py-1 text-xs font-medium text-gw-primary hover:bg-gw-peach" aria-label={`Manage services for ${c.name}`}>Services</button>
                    <button onClick={() => openEdit(c)} className="rounded-btn p-2 text-gw-muted hover:bg-slate-100" aria-label={`Edit ${c.name}`}>
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => toggleCategory(c)} className="rounded-btn p-2 text-gw-muted hover:bg-slate-100" aria-label={disabled ? `Enable ${c.name}` : `Disable ${c.name}`} title={disabled ? "Enable" : "Disable"}>
                      <Power size={15} />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add category" : `Edit ${editing?.name || ""}`} className="max-w-xl">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category name" required className="sm:col-span-2">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: editing === "new" ? slugify(e.target.value) : form.slug })} placeholder="e.g. AC technicians" />
          </Field>
          <Field label="Slug" hint="URL-safe id, lowercase-hyphenated" className="sm:col-span-2">
            <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="ac-technicians" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description shown on the categories page" />
          </Field>
          <Field label="Icon">
            <Select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
              {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm text-gw-text sm:col-span-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-4 w-4 accent-gw-primary" />
            Active (visible to customers)
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          <Button onClick={saveCategory} disabled={busy || !form.name.trim()}>Save category</Button>
        </div>
      </Modal>

      <Modal open={!!svcFor} onClose={() => setSvcFor(null)} title={`Services — ${svcFor?.name || ""}`} className="max-w-xl">
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {catServices.length === 0 && <p className="text-sm text-gw-muted">No services in this category yet.</p>}
          {catServices.map((s) => (
            <div key={s.id} className={`flex items-center justify-between rounded-btn border border-gw-border px-3 py-2 text-sm ${s.is_active ? "" : "opacity-50"}`}>
              <div>
                <span className="font-medium text-gw-text">{s.name}</span>
                {!s.is_active && <Badge tone="gray" className="ml-2">disabled</Badge>}
                {s.description && <div className="text-xs text-gw-muted">{s.description}</div>}
              </div>
              <div className="flex gap-1">
                <button onClick={() => { setEditingSvc(s); setSvcForm({ name: s.name, description: s.description || "", is_active: s.is_active }); }} className="rounded-btn p-1.5 text-gw-muted hover:bg-slate-100" aria-label={`Edit ${s.name}`}><Pencil size={14} /></button>
                <button onClick={() => toggleService(s)} className="rounded-btn p-1.5 text-gw-muted hover:bg-slate-100" aria-label={s.is_active ? `Disable ${s.name}` : `Enable ${s.name}`}><Power size={14} /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-btn bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase text-gw-muted">{editingSvc ? `Edit ${editingSvc.name}` : "Add service"}</div>
          <div className="mt-2 grid gap-2">
            <Input value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} placeholder="Service name" />
            <Input value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} placeholder="Description (optional)" />
            <label className="flex items-center gap-2 text-sm text-gw-text">
              <input type="checkbox" checked={svcForm.is_active} onChange={(e) => setSvcForm({ ...svcForm, is_active: e.target.checked })} className="h-4 w-4 accent-gw-primary" />
              Active
            </label>
            <div className="flex justify-end gap-2">
              {editingSvc && <Button variant="outline" size="sm" onClick={() => { setEditingSvc(null); setSvcForm({ name: "", description: "", is_active: true }); }}>Cancel edit</Button>}
              <Button size="sm" onClick={saveService} disabled={busy || !svcForm.name.trim()}>{editingSvc ? "Save" : "Add service"}</Button>
            </div>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export default function AdminCategories() {
  const { addCategory, updateCategory, toggleCategory, workers, logModeration, apiUser, refreshCatalog } = useApp();
  const [, force] = useState(0);
  const [editing, setEditing] = useState(null); // null | {} | category
  const [form, setForm] = useState({ name: "", description: "", icon: "sparkles", rateUnit: "per task", services: "", active: true });

  useEffect(() => subscribeCategories(() => force((n) => n + 1)), []);

  if (apiUser?.role === "admin") return <AdminCategoriesApi apiUser={apiUser} catalogRefresh={refreshCatalog} />;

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
