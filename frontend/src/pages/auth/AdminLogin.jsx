import React, { useState } from "react";
import { useNavigate } from "react-router";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { useApp } from "../../store/AppContext";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Field from "../../components/ui/Field";

// Admin console login — real backend JWT auth. The backend enforces
// role=admin on every /admin endpoint; non-admin logins are rejected here
// and again server-side.
export default function AdminLogin() {
  const { loginApi } = useApp();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const me = await loginApi(identifier.trim(), password);
      if (me.role !== "admin") {
        // Not an admin — do not leave a customer/worker session lying around
        // in a way that looks like admin access; admin APIs will 403 anyway.
        setError("This account does not have admin access.");
        return;
      }
      navigate("/admin");
    } catch (err) {
      setError(err.message || "Invalid credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-gw-cream px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gw-navy text-gw-cream"><ShieldCheck size={22} /></span>
        <h1 className="mt-4 text-2xl font-extrabold text-gw-navy">Admin console</h1>
        <p className="mt-1 text-sm text-gw-muted">Restricted access — authorised personnel only.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Phone or email" required>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="+91 …" autoComplete="username" />
          </Field>
          <Field label="Password" required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </Field>
          {error && <p className="text-sm font-medium text-gw-danger">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"} <ArrowRight size={16} /></Button>
        </form>
      </Card>
    </div>
  );
}
