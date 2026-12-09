import { useState } from "react";

import { api, CATEGORIES, describeError } from "../api.js";

const PICKUP_CATEGORIES = ["IRONING", "TAILOR"];

function BookingForm({ worker, onClose }) {
  const isPickup = PICKUP_CATEGORIES.includes(worker.category);
  const [itemCount, setItemCount] = useState("1");
  const [scheduledFor, setScheduledFor] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        worker_id: worker.user_id,
        booking_type: isPickup ? "MICRO_PICKUP" : "SCHEDULED_VISIT",
        notes: notes.trim() || undefined,
      };
      if (isPickup) {
        body.item_count = Number(itemCount);
      } else {
        body.scheduled_for = new Date(scheduledFor).toISOString();
      }
      setDone(await api.createOrder(body));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="list-item" style={{ marginTop: 16 }}>
      <h3>Book {worker.name}</h3>
      {done ? (
        <>
          <p className="success">
            Order placed. Total ₹{done.total_amount} · status {done.status}.
          </p>
          <div className="actions">
            <button className="secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          {isPickup ? (
            <>
              <label>Number of items</label>
              <input
                type="number"
                min="1"
                max="500"
                value={itemCount}
                onChange={(event) => setItemCount(event.target.value)}
              />
              <p className="muted">
                Priced as item count × the worker's base rate.
              </p>
            </>
          ) : (
            <>
              <label>Visit date and time</label>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(event) => setScheduledFor(event.target.value)}
                required
              />
            </>
          )}
          <label>Notes (optional)</label>
          <textarea
            rows="2"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <div className="actions">
            <button type="submit" disabled={busy || (!isPickup && !scheduledFor)}>
              {busy ? "Placing…" : "Place order"}
            </button>
            <button type="button" className="secondary" onClick={onClose}>
              Cancel
            </button>
          </div>
          {error ? <p className="error">{error}</p> : null}
        </form>
      )}
    </div>
  );
}

export default function Discover() {
  const [latitude, setLatitude] = useState("19.0760");
  const [longitude, setLongitude] = useState("72.8777");
  const [radiusKm, setRadiusKm] = useState("3");
  const [category, setCategory] = useState("");
  const [workers, setWorkers] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(4));
        setLongitude(position.coords.longitude.toFixed(4));
        setError("");
      },
      () => setError("Could not read your location. Enter coordinates manually.")
    );
  };

  const search = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSelected(null);
    try {
      setWorkers(
        await api.nearby({
          latitude,
          longitude,
          radiusKm,
          category: category || undefined,
        })
      );
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h2>Find nearby workers</h2>
      <form onSubmit={search}>
        <div className="row">
          <div>
            <label>Latitude</label>
            <input
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
            />
          </div>
          <div>
            <label>Longitude</label>
            <input
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
            />
          </div>
        </div>
        <div className="row">
          <div>
            <label>Radius (2–5 km)</label>
            <input
              value={radiusKm}
              onChange={(event) => setRadiusKm(event.target.value)}
            />
          </div>
          <div>
            <label>Category</label>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Any</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="actions">
          <button type="submit" disabled={loading}>
            {loading ? "Searching…" : "Search"}
          </button>
          <button type="button" className="secondary" onClick={useMyLocation}>
            Use my location
          </button>
        </div>
      </form>

      {error ? <p className="error">{error}</p> : null}

      {workers
        ? workers.length === 0
          ? <p className="muted">No available workers matched your search.</p>
          : workers.map((worker) => (
              <div className="list-item" key={worker.user_id}>
                <h3>{worker.name}</h3>
                <span className="badge">{worker.category}</span>
                <p className="muted">
                  {worker.spot_description} · {worker.distance_km} km away
                </p>
                <p className="muted">
                  ₹{worker.base_rate} per {worker.rate_unit}
                </p>
                <div className="actions">
                  <button onClick={() => setSelected(worker)}>Book</button>
                </div>
              </div>
            ))
        : null}

      {selected ? (
        <BookingForm worker={selected} onClose={() => setSelected(null)} />
      ) : null}
    </div>
  );
}
