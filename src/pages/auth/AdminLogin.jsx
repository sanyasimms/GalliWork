import React, { useState } from "react";
import { useNavigate } from "react-router";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { useApp } from "../../store/AppContext";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Field from "../../components/ui/Field";

// Admin console login — invite-only in production.
// Demo credentials are clearly labelled; real auth comes with the backend.
export default function AdminLogin() {
  const { demoLogin } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    // Demo check — any credentials matching the demo admin get in.
    if (email.trim().toLowerCase() === "admin@galliwork.local" && password === "admin123") {
      demoLogin("admin");
      navigate("/admin");
      return;
    }
    setError("Invalid credentials. Demo: admin@galliwork.local / admin123");
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-gw-cream px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gw-navy text-gw-cream"><ShieldCheck size={22} /></span>
        <h1 className="mt-4 text-2xl font-extrabold text-gw-navy">Admin console</h1>
        <p className="mt-1 text-sm text-gw-muted">Restricted access — authorised personnel only.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@galliwork.local" autoComplete="username" />
          </Field>
          <Field label="Password" required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </Field>
          {error && <p className="text-sm font-medium text-gw-danger">{error}</p>}
          <Button type="submit" size="lg" className="w-full">Sign in <ArrowRight size={16} /></Button>
        </form>
        <p className="mt-4 rounded-btn bg-gw-sand/50 px-3 py-2 text-center text-xs text-gw-body">
          Demo credentials — admin@galliwork.local / admin123
        </p>
      </Card>
    </div>
  );
}
