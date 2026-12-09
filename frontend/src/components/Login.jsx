import { useState } from "react";

import { api, describeError, setToken } from "../api.js";

export default function Login({ onAuthenticated }) {
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("CUSTOMER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const sendOtp = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.sendOtp(phone);
      setNotice("We sent a 6-digit code to your phone.");
      setStep("code");
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api.verifyOtp({
        phone,
        code,
        name: name.trim() || undefined,
        role,
      });
      setToken(result.access_token);
      await onAuthenticated();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="card">
        <div className="brand">GalliWork</div>
        <h1>Sign in</h1>
        <p className="muted">
          New accounts also need a name and a role. Existing accounts can leave
          those blank.
        </p>

        {step === "phone" ? (
          <form onSubmit={sendOtp}>
            <label htmlFor="phone">Phone number (with country code)</label>
            <input
              id="phone"
              placeholder="+919876543210"
              value={phone}
              onChange={(event) => setPhone(event.target.value.trim())}
              required
            />
            <div className="actions">
              <button type="submit" disabled={busy || !phone}>
                {busy ? "Sending…" : "Send code"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={verify}>
            <label>Phone</label>
            <input value={phone} readOnly />

            <label htmlFor="code">Verification code</label>
            <input
              id="code"
              inputMode="numeric"
              placeholder="123456"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
            />

            <label htmlFor="name">Name (new accounts only)</label>
            <input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />

            <label htmlFor="role">Role (new accounts only)</label>
            <select
              id="role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            >
              <option value="CUSTOMER">Customer</option>
              <option value="WORKER">Worker</option>
            </select>

            <div className="actions">
              <button type="submit" disabled={busy || code.length !== 6}>
                {busy ? "Verifying…" : "Verify and sign in"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setStep("phone")}
              >
                Change number
              </button>
            </div>
          </form>
        )}

        {notice && step === "code" ? <p className="success">{notice}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </div>
  );
}
