import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { User, Briefcase, ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { useApp } from "../../store/AppContext";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Field from "../../components/ui/Field";
import Badge from "../../components/ui/Badge";
import IdentityProofForm from "../../components/IdentityProofForm";
import WorkLocationsPanel from "../../components/worker/WorkLocationsPanel";
import { serviceModeToBackend } from "../../lib/workers";
import { cx } from "../../components/ui/cx";

const STEPS = ["role", "phone", "details", "done"];

export default function Signup({ lockRole }) {
  const { register, registerWorkerProfile, registerApi, authUser, catalogCategories, catalog, createWorkerProfileApi, addWorkerServiceApi, addWorkerLocationApi } = useApp();
  const workerApi = { createWorkerProfileApi, addWorkerServiceApi, addWorkerLocationApi };
  const catalogServices = catalog?.services || [];
  const navigate = useNavigate();
  const preset = lockRole || null;
  const [step, setStep] = useState(preset ? "phone" : "role");
  const [role, setRole] = useState(preset || "customer");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [form, setForm] = useState({ name: "", categories: [], rate: "", rateUnit: "per task", locality: "indiranagar", about: "" });
  const [proof, setProof] = useState({ type: "Aadhaar", number: "", photoName: "" });
  const [proofError, setProofError] = useState("");
  const [workLocs, setWorkLocs] = useState([]);
  const [serviceMode, setServiceMode] = useState("visit");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const activeCategories = useMemo(() => catalogCategories.filter((c) => c.active !== false), [catalogCategories]);

  const go = (s) => { setError(""); setStep(s); };

  const sendOtp = () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) { setError("Enter a valid 10-digit phone number"); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters"); return; }
    go("details");
  };

  const submit = async () => {
    if (!form.name.trim()) { setError("Please enter your name"); return; }
    if (role === "worker" && form.categories.length === 0) { setError("Select at least one service category"); return; }
    if (role === "worker" && (!form.rate || Number(form.rate) <= 0)) { setError("Enter your starting price"); return; }
    if (role === "worker" && proof.number.trim().length < 4) {
      setProofError("Enter your ID number — it's required for worker verification");
      return;
    }
    if (role === "worker" && workLocs.length === 0) {
      setError("Add at least one working location");
      return;
    }
    setProofError("");
    setBusy(true);
    try {
      // 1) Real account via backend (customer | worker only).
      await registerApi({
        full_name: form.name.trim(), phone: `+91${phone.replace(/\D/g, "")}`,
        email: email.trim() || undefined, password, role,
      });
      // 2) Worker profile details.
      if (role === "worker") {
        const primary = workLocs.find((l) => l.isPrimary) || workLocs[0];
        // Real backend profile + services + locations (JWT already set by registerApi).
        try {
          const { createWorkerProfileApi, addWorkerServiceApi, addWorkerLocationApi } = workerApi;
          await createWorkerProfileApi({
            display_name: form.name.trim(),
            business_name: null,
            bio: form.about || null,
            experience: null,
          });
          // Add every catalog service in the chosen categories at the worker's rate.
          const catUuids = activeCategories.filter((c) => form.categories.includes(c.id)).map((c) => c._uuid).filter(Boolean);
          const svcIds = (catalogServices || [])
            .filter((s) => catUuids.includes(s.category_id) && s.is_active !== false)
            .map((s) => s.id);
          for (const sid of svcIds) {
            await addWorkerServiceApi({ service_id: sid, price: Number(form.rate) || 1, pricing_type: form.rateUnit || "per task", is_available: true });
          }
          for (const loc of workLocs) {
            await addWorkerLocationApi({
              label: loc.name || loc.label || "Work location",
              house_flat_room: loc.houseFlatRoom || loc.flat || null,
              building: loc.building || null, floor: loc.floor || null, street: loc.street || null,
              locality: loc.locality || null, landmark: loc.landmark || null,
              city: loc.city || null, state: loc.state || null, pincode: loc.pincode || null,
              latitude: loc.lat ?? null, longitude: loc.lng ?? null,
              service_radius_km: loc.radiusKm ?? 5,
              service_mode: serviceModeToBackend(loc.serviceMode || serviceMode),
              is_primary: !!loc.isPrimary,
              is_public: !!(loc.public ?? loc.isPublic),
            });
          }
        } catch (e2) {
          setError(`Account created, but worker profile setup failed: ${e2.message}`);
          go("done");
          return;
        }
      }
      go("done");
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const finish = () => navigate(role === "worker" ? "/partner" : "/customer");
  const toggleCat = (id) =>
    setForm((f) => ({ ...f, categories: f.categories.includes(id) ? f.categories.filter((c) => c !== id) : [...f.categories, id] }));

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-gw-cream px-4 py-10">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        {/* progress */}
        <div className="mb-6 flex items-center gap-2">
          {STEPS.slice(0, 4).map((s, i) => (
            <React.Fragment key={s}>
              <span className={cx("h-1.5 flex-1 rounded-full", STEPS.indexOf(step) >= i ? "bg-gw-navy" : "bg-gw-sand")} />
            </React.Fragment>
          ))}
        </div>

        {step === "role" && (
          <div>
            <h1 className="text-2xl font-extrabold text-gw-navy">Create your account</h1>
            <p className="mt-1 text-sm text-gw-muted">How will you use GalliWork?</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { r: "customer", icon: User, title: "I need a service", sub: "Book trusted local professionals" },
                { r: "worker", icon: Briefcase, title: "I want to work", sub: "Offer your skills, zero commission" },
              ].map(({ r, icon: Icon, title, sub }) => (
                <button
                  key={r}
                  onClick={() => { setRole(r); go("phone"); }}
                  className="rounded-card border-2 border-gw-border bg-gw-surface p-5 text-left transition-all hover:border-gw-navy hover:shadow-pop"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gw-sand/60 text-gw-navy"><Icon size={22} /></span>
                  <div className="mt-3 font-bold text-gw-navy">{title}</div>
                  <div className="mt-1 text-xs text-gw-muted">{sub}</div>
                </button>
              ))}
            </div>
            <p className="mt-5 text-center text-sm text-gw-muted">
              Already have an account? <Link to="/login" className="font-bold text-gw-navy">Log in</Link>
            </p>
          </div>
        )}

        {step === "phone" && (
          <div>
            {!preset && (
              <button onClick={() => go("role")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-gw-muted hover:text-gw-navy">
                <ArrowLeft size={15} /> Back
              </button>
            )}
            <h1 className="text-2xl font-extrabold text-gw-navy">
              {role === "worker" ? "Register as a worker" : "Sign up as a customer"}
            </h1>
            <p className="mt-1 text-sm text-gw-muted">Enter your phone number and choose a password.</p>
            <div className="mt-6">
              <Field label="Phone number" required hint="Used to log in — no OTP needed">
                <div className="flex">
                  <span className="flex items-center rounded-l-btn border border-r-0 border-gw-border bg-gw-bg px-3 text-sm font-semibold text-gw-muted">+91</span>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" inputMode="numeric" className="rounded-l-none" />
                </div>
              </Field>
              <div className="mt-3">
                <Field label="Email" required hint="Optional for login — used for receipts">
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" />
                </Field>
              </div>
              <div className="mt-3">
                <Field label="Password" required hint="Minimum 8 characters">
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a password" autoComplete="new-password" />
                </Field>
              </div>
              {error && <p className="mt-2 text-sm font-medium text-gw-danger">{error}</p>}
              <Button size="lg" className="mt-5 w-full" onClick={sendOtp}>Continue <ArrowRight size={16} /></Button>
            </div>
          </div>
        )}



        {step === "details" && (
          <div>
            <button onClick={() => go("phone")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-gw-muted hover:text-gw-navy">
              <ArrowLeft size={15} /> Back
            </button>
            <h1 className="text-2xl font-extrabold text-gw-navy">Complete your profile</h1>
            <p className="mt-1 text-sm text-gw-muted">{role === "worker" ? "Tell customers what you can do." : "Just a couple of details."}</p>

            <div className="mt-6 space-y-4">
              <Field label="Full name" required>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={role === "worker" ? "e.g. Ramesh Yadav" : "e.g. Aarav Sharma"} />
              </Field>

              {role === "worker" && (
                <>
                  <Field label="Service categories" required hint="Pick everything you offer">
                    <div className="flex flex-wrap gap-2">
                      {activeCategories.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCat(c.id)}
                          className={cx(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                            form.categories.includes(c.id) ? "border-gw-navy bg-gw-navy text-gw-cream" : "border-gw-border bg-gw-surface text-gw-body hover:border-gw-sage"
                          )}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Starting price (₹)" required>
                      <Input type="number" min="1" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} placeholder="150" />
                    </Field>
                    <Field label="Per">
                      <Select value={form.rateUnit} onChange={(e) => setForm({ ...form, rateUnit: e.target.value })}>
                        <option value="per task">per task</option>
                        <option value="per visit">per visit</option>
                        <option value="per hour">per hour</option>
                        <option value="per sq ft">per sq ft</option>
                      </Select>
                    </Field>
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-gw-text">Working location & service area</p>
                    <WorkLocationsPanel
                      locations={workLocs}
                      serviceMode={serviceMode}
                      onServiceMode={setServiceMode}
                      onSaveLocation={(rec) =>
                        setWorkLocs((prev) => {
                          const i = prev.findIndex((x) => x.id === rec.id);
                          const next = i === -1 ? [...prev, rec] : prev.map((x) => (x.id === rec.id ? rec : x));
                          if (!next.some((x) => x.isPrimary)) {
                            const j = next.findIndex((x) => x.id === rec.id);
                            if (j > -1) next[j] = { ...next[j], isPrimary: true };
                          }
                          return next;
                        })
                      }
                      onDeleteLocation={(id) =>
                        setWorkLocs((prev) => {
                          const next = prev.filter((x) => x.id !== id);
                          if (!next.some((x) => x.isPrimary) && next.length) next[0] = { ...next[0], isPrimary: true };
                          return next;
                        })
                      }
                      onSetPrimary={(id) => setWorkLocs((prev) => prev.map((x) => ({ ...x, isPrimary: x.id === id })))}
                    />
                  </div>
                  <Field label="About your work" hint="Optional — shown on your public profile">
                    <Input value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} placeholder="e.g. 5 years experience in ironing & laundry" />
                  </Field>
                  <div>
                    <p className="mb-2 text-sm font-semibold text-gw-text">Identity verification <span className="text-gw-danger">*</span></p>
                    <p className="mb-3 text-xs text-gw-muted">Workers must verify their identity before going live. Admin reviews it privately.</p>
                    <IdentityProofForm value={proof} onChange={setProof} error={proofError} />
                  </div>
                  <p className="flex items-start gap-2 rounded-btn bg-gw-mint px-3 py-2.5 text-xs text-gw-body">
                    <ShieldCheck size={15} className="mt-0.5 shrink-0 text-gw-sage" />
                    Your profile goes live after admin verification. Until then customers won't see you in discovery.
                  </p>
                </>
              )}

              {error && <p className="text-sm font-medium text-gw-danger">{error}</p>}
              <Button size="lg" className="w-full" onClick={submit} disabled={busy}>
                {busy ? "Creating account…" : role === "worker" ? "Create worker account" : "Create account"} <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="py-6 text-center">
            <CheckCircle2 size={52} className="mx-auto text-gw-sage" />
            <h1 className="mt-4 text-2xl font-extrabold text-gw-navy">You're all set!</h1>
            <p className="mt-2 text-sm text-gw-muted">
              {role === "worker"
                ? "Your worker profile was created and is pending verification. The admin team will review it shortly."
                : "Welcome to GalliWork. Start exploring trusted local professionals."}
            </p>
            <Button size="lg" className="mt-6" onClick={finish}>
              {role === "worker" ? "Go to worker portal" : "Start exploring"} <ArrowRight size={16} />
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
