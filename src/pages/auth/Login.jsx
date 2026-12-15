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
  const { login, demoLogin, authUser } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const goHome = (user) => navigate(PORTAL_HOME[user.role] || "/customer");

  const demo = (role) => {
    const u = demoLogin(role);
    if (u) goHome(u);
  };

  const sendOtp = () => {
    if (phone.replace(/\D/g, "").length < 10) { setError("Enter a valid 10-digit phone number"); return; }
    setError(""); setStep("otp");
  };

  const verify = () => {
    if (otp.trim().length < 4) { setError("Enter the OTP sent to your phone"); return; }
    const user = login(phone);
    if (!user) {
      setError("No account found with this number — create one instead.");
      return;
    }
    if (portal && user.role !== portal) {
      setError(`This number belongs to a ${ROLE_LABEL[user.role]} account. Use the ${ROLE_LABEL[user.role]} portal instead.`);
      return;
    }
    goHome(user);
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-gw-cream px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8">
        {step === "phone" ? (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gw-sand/60 text-gw-navy"><LogIn size={22} /></span>
            <h1 className="mt-4 text-2xl font-extrabold text-gw-navy">Welcome back</h1>
            <p className="mt-1 text-sm text-gw-muted">
              {portal === "worker" ? "Partner portal — log in with your worker account." : "Log in with your phone number."}
            </p>
            <div className="mt-6">
              <Field label="Phone number" required hint="Demo mode: any registered number, OTP is 123456">
                <div className="flex">
                  <span className="flex items-center rounded-l-btn border border-r-0 border-gw-border bg-gw-bg px-3 text-sm font-semibold text-gw-muted">+91</span>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" inputMode="numeric" className="rounded-l-none" />
                </div>
              </Field>
              {error && <p className="mt-2 text-sm font-medium text-gw-danger">{error}</p>}
              <Button size="lg" className="mt-5 w-full" onClick={sendOtp}>Send OTP <ArrowRight size={16} /></Button>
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

              {/* Labelled demo access */}
              <div className="mt-5 border-t border-gw-border pt-4">
                <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-wide text-gw-muted">Demo access (no OTP)</p>
                <div className="flex justify-center gap-2">
                  {(!portal || portal === "customer") && (
                    <button onClick={() => demo("customer")} className="rounded-btn border border-gw-border bg-gw-surface px-3 py-1.5 text-xs font-bold text-gw-navy hover:bg-gw-sand/50">Customer demo</button>
                  )}
                  {(!portal || portal === "worker") && (
                    <button onClick={() => demo("worker")} className="rounded-btn border border-gw-border bg-gw-surface px-3 py-1.5 text-xs font-bold text-gw-navy hover:bg-gw-sand/50">Worker demo</button>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <button onClick={() => { setStep("phone"); setError(""); }} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-gw-muted hover:text-gw-navy">
              <ArrowLeft size={15} /> Back
            </button>
            <h1 className="text-2xl font-extrabold text-gw-navy">Verify your number</h1>
            <p className="mt-1 text-sm text-gw-muted">Enter the 6-digit code sent to <span className="font-semibold text-gw-body">+91 {phone}</span></p>
            <div className="mt-6">
              <Field label="OTP" required>
                <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" className="text-center text-lg tracking-[0.4em]" />
              </Field>
              {error && <p className="mt-2 text-sm font-medium text-gw-danger">{error}</p>}
              <div className="mt-2 flex items-center justify-between">
                <button onClick={sendOtp} className="text-sm font-semibold text-gw-navy hover:underline">Resend OTP</button>
                <span className="text-xs text-gw-muted">Demo hint: 123456</span>
              </div>
              <Button size="lg" className="mt-5 w-full" onClick={verify}>Log in <ArrowRight size={16} /></Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
