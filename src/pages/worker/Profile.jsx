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
import IdentityProofForm, { maskIdNumber } from "../../components/IdentityProofForm";
import WorkLocationsPanel from "../../components/worker/WorkLocationsPanel";
import { ShieldCheck, ShieldAlert, Clock } from "lucide-react";
import { getCategory } from "../../data/categories";
import { LOCALITIES } from "../../data/localities";

export default function WorkerProfilePage() {
  const {
    getWorker, updateWorker, myWorkerId,
    workLocations, saveWorkLocation, deleteWorkLocation, setPrimaryWorkLocation,
  } = useApp();
  const worker = getWorker(myWorkerId);
  const workerLocs = workLocations.filter((l) => l.workerId === worker?.id);
  const [form, setForm] = useState({
    name: worker?.name || "",
    phone: worker?.phone || "",
    about: worker?.about || "",
    tags: (worker?.tags || []).join(", "),
  });
  const [proof, setProof] = useState({ type: "Aadhaar", number: "", photoName: "" });
  const [proofMsg, setProofMsg] = useState("");
  const [saved, setSaved] = useState(false);

  if (!worker) return null;

  // Push the primary working location into the worker record so discovery,
  // distance matching and the public profile all use the same source.
  const syncWorker = (locs, mode) => {
    const primary = locs.find((l) => l.isPrimary) || locs[0] || null;
    const pub = locs.find((l) => l.public) || null;
    const locName = primary?.locality || "";
    const locId = LOCALITIES.find((l) => l.name.toLowerCase() === String(locName).toLowerCase())?.id;
    updateWorker(worker.id, {
      serviceMode: mode || worker.serviceMode || "visit",
      location: locId || locName || worker.location,
      lat: primary?.lat ?? null,
      lng: primary?.lng ?? null,
      radiusKm: primary?.radiusKm ?? worker.radiusKm ?? 5,
      // Public shop address is opt-in only; private house details stay hidden.
      publicAddress: pub ? [pub.name || pub.building, pub.locality].filter(Boolean).join(", ") : null,
    });
  };

  const upsertLoc = (rec) => {
    const tagged = { ...rec, workerId: worker.id };
    const next = workerLocs.some((x) => x.id === tagged.id)
      ? workerLocs.map((x) => (x.id === tagged.id ? tagged : x))
      : [...workerLocs, tagged];
    const fixed = next.some((l) => l.isPrimary) ? next : (next.length ? [{ ...next[0], isPrimary: true }, ...next.slice(1)] : next);
    saveWorkLocation(tagged);
    syncWorker(fixed, worker.serviceMode);
  };

  const deleteLoc = (id) => {
    const next = workerLocs.filter((x) => x.id !== id);
    const fixed = next.some((l) => l.isPrimary) ? next : (next.length ? [{ ...next[0], isPrimary: true }, ...next.slice(1)] : next);
    deleteWorkLocation(id);
    syncWorker(fixed, worker.serviceMode);
  };

  const setPrimary = (id) => {
    setPrimaryWorkLocation(id);
    const next = workerLocs.map((l) => ({ ...l, isPrimary: l.id === id }));
    syncWorker(next, worker.serviceMode);
  };

  const setMode = (mode) => {
    updateWorker(worker.id, { serviceMode: mode });
    syncWorker(workerLocs, mode);
  };

  const submitProof = () => {
    if (proof.number.trim().length < 4) {
      setProofMsg("Enter your ID number to submit for verification.");
      return;
    }
    updateWorker(worker.id, {
      identityProof: {
        type: proof.type,
        maskedNumber: maskIdNumber(proof.number),
        photoName: proof.photoName || "",
        submittedAt: new Date().toISOString(),
      },
      verificationRejection: null, // resubmission clears the old rejection
    });
    setProof({ type: "Aadhaar", number: "", photoName: "" });
    setProofMsg("Submitted — the admin team will review it shortly.");
  };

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
          <Card>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gw-text">
              Identity verification
              {worker.identityVerified ? (
                <Badge tone="green"><ShieldCheck size={12} /> Verified</Badge>
              ) : worker.verificationRejection ? (
                <Badge tone="red"><ShieldAlert size={12} /> Rejected</Badge>
              ) : (
                <Badge tone="amber"><Clock size={12} /> Pending</Badge>
              )}
            </h3>
            {worker.identityProof ? (
              <p className="mt-2 text-xs text-gw-muted">
                {worker.identityProof.type} · {worker.identityProof.maskedNumber}
                {worker.identityProof.photoName ? ` · ${worker.identityProof.photoName}` : ""}
              </p>
            ) : (
              <p className="mt-2 text-xs text-gw-muted">No identity proof submitted yet.</p>
            )}
            {worker.verificationRejection && (
              <p className="mt-2 rounded-btn bg-red-50 p-2.5 text-xs text-red-700">
                Rejection reason: {worker.verificationRejection}
              </p>
            )}
            {proofMsg && <p className="mt-2 text-xs font-semibold text-gw-success">{proofMsg}</p>}
            <div className="mt-3">
              <IdentityProofForm value={proof} onChange={setProof} />
              <Button size="sm" className="mt-3 w-full" onClick={submitProof}>
                {worker.identityProof ? "Resubmit proof" : "Submit proof"}
              </Button>
            </div>
          </Card>
          <Card className="bg-slate-50">
            <p className="text-xs text-gw-muted">
              Your identity documents are private. Only your verification status is shown to customers —
              never document numbers or images.
            </p>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <h3 className="text-sm font-semibold text-gw-text">Working locations & service area</h3>
        <p className="mt-1 text-xs text-gw-muted">
          Customers discover you based on your primary location and service radius. Your exact address stays private.
        </p>
        <div className="mt-4">
          <WorkLocationsPanel
            locations={workerLocs}
            serviceMode={worker.serviceMode || "visit"}
            onServiceMode={setMode}
            onSaveLocation={upsertLoc}
            onDeleteLocation={deleteLoc}
            onSetPrimary={setPrimary}
          />
        </div>
      </Card>
    </PageShell>
  );
}
