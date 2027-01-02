import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, LogIn } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { PORTAL_HOME } from "../../components/RequirePortal";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Field from "../../components/ui/Field";

const ROLE_LABEL = { customer: "customer", worker: "worker (partner)", admin: "admin" };

export default function Login({ portal }) {
  const { loginApi, apiReady } = useApp();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const goHome = (role) => navigate(PORTAL_HOME[role] || "/customer");

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) { setError("Enter your phone/email and password"); return; }
    setBusy(true); setError("");
    try {
      const me = await loginApi(identifier.trim(), password);
      if (portal && me.role !== portal) {
        // wrong portal — log out of this session view but keep token? Better: keep token, just show error.
        setError(`This account is a ${ROLE_LABEL[me.role] || me.role} account. Use the ${ROLE_LABEL[me.role] || "matching"} portal instead.`);
        setBusy(false);
        return;
      }
      goHome(me.role);
    } catch (err) {
      setError(err.message || "Login failed. Check your credentials.");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-gw-cream px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gw-sand/60 text-gw-navy"><LogIn size={22} /></span>
        <h1 className="mt-4 text-2xl font-extrabold text-gw-navy">Welcome back</h1>
        <p className="mt-1 text-sm text-gw-muted">
          {portal === "worker" ? "Partner portal — log in with your worker account." : "Log in with your phone number or email."}
        </p>
        <form onSubmit={submit} className="mt-6">
          <Field label="Phone or email" required>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="98765 43210 or you@email.com" autoComplete="username" />
          </Field>
          <div className="mt-4">
            <Field label="Password" required>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" />
            </Field>
          </div>
          {error && <p className="mt-2 text-sm font-medium text-gw-danger">{error}</p>}
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={busy || !apiReady}>
            {busy ? "Logging in…" : "Log in"} <ArrowRight size={16} />
          </Button>
          {!portal && (
            <p className="mt-4 text-center text-sm text-gw-muted">
              New to GalliWork? <Link to="/signup" className="font-bold text-gw-navy">Create an account</Link>
            </p>
          )}
          {portal === "worker" && (
            <p className="mt-4 text-center text-sm text-gw-muted">
              New partner? <Link to="/partner/signup" className="font-bold text-gw-navy">Register as a worker</Link>
            </p>
          )}
        </form>
      </Card>
    </div>
  );
}
