import { useEffect, useState } from "react";

import { api, CATEGORIES, describeError } from "../api.js";

export default function WorkerPanel() {
  const [form, setForm] = useState({
    category: "IRONING",
    spot_description: "",
    latitude: "19.0760",
    longitude: "72.8777",
    base_rate: "20",
    rate_unit: "item",
  });
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const existing = await api.getMyWorkerProfile();
        if (active && existing) {
          setProfile(existing);
          setForm({
            category: existing.category,
            spot_description: existing.spot_description,
            latitude: String(existing.latitude),
            longitude: String(existing.longitude),
            base_rate: String(existing.base_rate),
            rate_unit: existing.rate_unit,
          });
        }
      } catch {
        // A 404 simply means no profile has been created yet.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const update = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await api.saveWorkerProfile({
        category: form.category,
        spot_description: form.spot_description,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        base_rate: Number(form.base_rate),
        rate_unit: form.rate_unit,
      });
      setProfile(saved);
      setMessage("Profile saved.");
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailability = async () => {
    if (!profile) {
      setError("Save your profile before setting availability.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await api.setWorkerStatus({
        is_available: !profile.is_available,
      });
      setProfile(updated);
      setMessage(updated.is_available ? "You are now available." : "You are now offline.");
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2>Worker profile</h2>
      <form onSubmit={save}>
        <label>Service category</label>
        <select value={form.category} onChange={update("category")}>
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <label>Spot description</label>
        <input
          value={form.spot_description}
          onChange={update("spot_description")}
          placeholder="e.g. Stall outside Gate 2"
          required
        />

        <div className="row">
          <div>
            <label>Latitude</label>
            <input value={form.latitude} onChange={update("latitude")} />
          </div>
          <div>
            <label>Longitude</label>
            <input value={form.longitude} onChange={update("longitude")} />
          </div>
        </div>

        <div className="row">
          <div>
            <label>Base rate</label>
            <input
              type="number"
              min="0"
              value={form.base_rate}
              onChange={update("base_rate")}
            />
          </div>
          <div>
            <label>Rate unit</label>
            <input value={form.rate_unit} onChange={update("rate_unit")} />
          </div>
        </div>

        <div className="actions">
          <button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={toggleAvailability}
            disabled={busy}
          >
            {profile?.is_available ? "Go offline" : "Go available"}
          </button>
        </div>
      </form>

      {profile ? (
        <p className="muted">
          Current status: {profile.is_available ? "available" : "offline"}
        </p>
      ) : null}
      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
