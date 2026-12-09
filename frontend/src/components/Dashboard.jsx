import { useState } from "react";

import { api, describeError } from "../api.js";
import Discover from "./Discover.jsx";
import Orders from "./Orders.jsx";
import WorkerPanel from "./WorkerPanel.jsx";

export default function Dashboard({ user, onUserChange, onLogout }) {
  const isWorker = user.role === "WORKER";
  const [tab, setTab] = useState(isWorker ? "profile" : "discover");
  const [locality, setLocality] = useState(user.locality || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const saveLocality = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const updated = await api.setLocality(locality.trim());
      onUserChange(updated);
      setMessage("Locality saved.");
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <header className="app-header">
        <span className="brand">GalliWork</span>
        <div className="muted">
          {user.name} · {user.role}
          <button
            className="secondary"
            style={{ marginLeft: 8 }}
            onClick={onLogout}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="card">
        <h2>Your locality</h2>
        <p className="muted">
          Used for neighbor vouches. Both accounts must share a locality to
          vouch.
        </p>
        <div className="row">
          <input
            placeholder="e.g. Andheri West"
            value={locality}
            onChange={(event) => setLocality(event.target.value)}
          />
          <button onClick={saveLocality} disabled={saving || !locality.trim()}>
            {saving ? "Saving…" : "Save locality"}
          </button>
        </div>
        {message ? <p className="success">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>

      <div className="tabs">
        {isWorker ? (
          <>
            <button
              className={tab === "profile" ? "active" : ""}
              onClick={() => setTab("profile")}
            >
              My profile
            </button>
            <button
              className={tab === "jobs" ? "active" : ""}
              onClick={() => setTab("jobs")}
            >
              My jobs
            </button>
          </>
        ) : (
          <>
            <button
              className={tab === "discover" ? "active" : ""}
              onClick={() => setTab("discover")}
            >
              Find workers
            </button>
            <button
              className={tab === "orders" ? "active" : ""}
              onClick={() => setTab("orders")}
            >
              My orders
            </button>
          </>
        )}
      </div>

      {isWorker
        ? tab === "profile"
          ? <WorkerPanel />
          : <Orders role="WORKER" />
        : tab === "discover"
          ? <Discover />
          : <Orders role="CUSTOMER" />}
    </div>
  );
}
