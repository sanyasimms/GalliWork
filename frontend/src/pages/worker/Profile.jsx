import React, { useEffect, useState } from "react";
import { useApp } from "../../store/AppContext";
import { reviewsApi } from "../../lib/api";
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
import { serviceModeToBackend } from "../../lib/workers";

const VERIF_TONE = { verified: "green", pending: "amber", rejected: "red", unverified: "gray" };
const VERIF_LABEL = { verified: "Verified", pending: "Pending", rejected: "Rejected", unverified: "Unverified" };

function locToApiPayload(rec) {
  return {
    label: rec.name || rec.label || "Work location",
    house_flat_room: rec.houseFlatRoom || rec.flat || null,
    building: rec.building || null, floor: rec.floor || null, street: rec.street || null,
    locality: rec.locality || null, landmark: rec.landmark || null,
    city: rec.city || null, state: rec.state || null, pincode: rec.pincode || null,
    latitude: rec.lat ?? null, longitude: rec.lng ?? null,
    service_radius_km: rec.radiusKm ?? 5,
    service_mode: serviceModeToBackend(rec.serviceMode || "visit"),
    is_primary: !!rec.isPrimary,
    is_public: !!(rec.public ?? rec.isPublic),
  };
}

// API-backed profile editor for authenticated worker accounts.
function ApiWorkerProfile() {
  const {
    apiWorkerProfile, workerLocations, apiWorkerStatus, apiWorkerError, refreshWorker,
    updateWorkerProfileApi, createWorkerProfileApi, addWorkerLocationApi, updateWorkerLocationApi, removeWorkerLocationApi,
  } = useApp();
  const p = apiWorkerProfile;
  const [form, setForm] = useState({ display_name: "", business_name: "", bio: "", experience: "" });
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const [myReviews, setMyReviews] = useState(null);

  useEffect(() => {
    reviewsApi.mine().then((r) => setMyReviews(r.items || [])).catch(() => setMyReviews([]));
  }, []);

  if (p && !loaded) {
    setForm({ display_name: p.display_name || "", business_name: p.business_name || "", bio: p.bio || "", experience: p.experience || "" });
    setLoaded(true);
  }
  if (apiWorkerStatus === "loading" && !p) return <PageShell><p className="mt-6 text-sm text-gw-muted">Loading your profile…</p></PageShell>;
  if (!p) {
    return (
      <PageShell>
        <PageHeader title="Worker profile" subtitle="Create your public worker profile." />
        <Card className="mt-6 max-w-lg p-5">
          {apiWorkerStatus === "error" ? (
            <><p className="text-sm text-gw-danger">{apiWorkerError}</p><Button className="mt-3" variant="outline" onClick={refreshWorker}>Retry</Button></>
          ) : (
            <>
              <p className="text-sm text-gw-muted">You don't have a worker profile yet. Create one to appear in discovery after verification.</p>
              <Field label="Display name" className="mt-3">
                <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Your name" />
              </Field>
              {err && <p className="mt-2 text-sm font-medium text-gw-danger">{err}</p>}
              <Button className="mt-3" disabled={!form.display_name.trim()} onClick={async () => {
                setErr("");
                try { await createWorkerProfileApi({ display_name: form.display_name.trim() }); } catch (e) { setErr(e.message); }
              }}>Create worker profile</Button>
            </>
          )}
        </Card>
      </PageShell>
    );
  }

  const primary = workerLocations.find((l) => l.isPrimary) || workerLocations[0] || null;
  const panelMode = primary?.serviceMode || "visit";

  const save = async (e) => {
    e.preventDefault(); setErr("");
    try {
      await updateWorkerProfileApi({
        display_name: form.display_name.trim() || undefined,
        business_name: form.business_name.trim() || null,
        bio: form.bio || null,
        experience: form.experience || null,
      });
      setSaved(true); setTimeout(() => setSaved(false), 2500);
    } catch (e2) { setErr(e2.message); }
  };

  const saveLoc = async (rec) => {
    try {
      if (rec._api) await updateWorkerLocationApi(rec.id, locToApiPayload(rec));
      else await addWorkerLocationApi(locToApiPayload(rec));
    } catch (e) { setErr(e.message); }
  };
  const delLoc = async (id) => { try { await removeWorkerLocationApi(id); } catch (e) { setErr(e.message); } };
  const setPrimary = async (id) => { try { await updateWorkerLocationApi(id, { is_primary: true }); } catch (e) { setErr(e.message); } };
  const setMode = async (mode) => {
    if (!primary) return;
    try { await updateWorkerLocationApi(primary.id, { service_mode: serviceModeToBackend(mode) }); } catch (e) { setErr(e.message); }
  };

  const vs = p.verification_status || "unverified";
  return (
    <PageShell>
      <PageHeader title="Worker profile" subtitle="Customers see this information on your public profile." />
      {err && <p className="mt-3 text-sm font-medium text-gw-danger">{err}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" required>
              <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
            </Field>
            <Field label="Business name">
              <Input value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} placeholder="e.g. Sharma Plumbing" />
            </Field>
            <Field label="Experience" hint="e.g. 5 years">
              <Input value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} />
            </Field>
            <Field label="About you" className="sm:col-span-2">
              <Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">{saved ? "Saved ✓" : "Save profile"}</Button>
            </div>
          </form>
        </Card>
        <div className="space-y-4">
          <Card>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gw-text">
              Verification status
              <Badge tone={VERIF_TONE[vs] || "gray"}>{VERIF_LABEL[vs] || vs}</Badge>
            </h3>
            <p className="mt-2 text-xs text-gw-muted">
              {vs === "verified"
                ? "Your profile is live — customers can find and book you."
                : "Your profile goes live after admin verification. Until then customers won't see you in discovery."}
            </p>
            {p.rejection_reason && <p className="mt-2 rounded-btn bg-red-50 p-2.5 text-xs text-red-700">Rejection reason: {p.rejection_reason}</p>}
            <p className="mt-2 text-xs text-gw-muted">★ {Number(p.average_rating || 0).toFixed(1)} · {p.total_reviews || 0} reviews</p>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-gw-text">Recent reviews</h3>
            {myReviews === null ? (
              <p className="mt-2 text-xs text-gw-muted">Loading…</p>
            ) : myReviews.length === 0 ? (
              <p className="mt-2 text-xs text-gw-muted">No reviews yet — customers can review after a completed booking.</p>
            ) : (
              <div className="mt-2 space-y-3">
                {myReviews.slice(0, 5).map((r) => (
                  <div key={r.id} className="border-b border-gw-border/60 pb-2 last:border-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-gw-text">{r.customer_name}</span>
                      <span className="text-gw-muted">{"★".repeat(r.rating)}{r.created_at ? ` · ${r.created_at.slice(0, 10)}` : ""}</span>
                    </div>
                    {r.comment && <p className="mt-1 text-xs text-gw-muted">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="bg-slate-50">
            <p className="text-xs text-gw-muted">
              Identity documents are submitted during signup and reviewed privately by the admin team.
            </p>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <h3 className="text-sm font-semibold text-gw-text">Working locations & service area</h3>
        <p className="mt-1 text-xs text-gw-muted">
          Customers discover you based on your primary location and service radius. Your exact address stays private unless you mark a location public.
        </p>
        <div className="mt-4">
          <WorkLocationsPanel
            locations={workerLocations}
            serviceMode={panelMode}
            onServiceMode={setMode}
            onSaveLocation={saveLoc}
            onDeleteLocation={delLoc}
            onSetPrimary={setPrimary}
          />
        </div>
      </Card>
    </PageShell>
  );
}

export default function WorkerProfilePage() {
  const {
    getWorker, updateWorker, myWorkerId, isApiWorker,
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

  if (isApiWorker) return <ApiWorkerProfile />;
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
