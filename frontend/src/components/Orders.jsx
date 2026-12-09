import { useCallback, useEffect, useState } from "react";

import { api, describeError } from "../api.js";

function nextActions(order, role) {
  if (role === "CUSTOMER") {
    if (order.status === "PENDING" || order.status === "ACCEPTED") {
      return [{ label: "Cancel", status: "CANCELLED" }];
    }
    return [];
  }
  if (order.status === "PENDING") {
    return [
      { label: "Accept", status: "ACCEPTED" },
      { label: "Cancel", status: "CANCELLED" },
    ];
  }
  if (order.status === "ACCEPTED") {
    return order.booking_type === "SCHEDULED_VISIT"
      ? [
          { label: "Complete", status: "COMPLETED" },
          { label: "Cancel", status: "CANCELLED" },
        ]
      : [
          { label: "Mark picked up", status: "PICKED_UP" },
          { label: "Cancel", status: "CANCELLED" },
        ];
  }
  if (order.status === "PICKED_UP") {
    return [{ label: "Complete", status: "COMPLETED" }];
  }
  return [];
}

function ReviewForm({ order, onDone }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [vouch, setVouch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.createReview({
        job_order_id: order.id,
        rating: Number(rating),
        comment: comment.trim() || undefined,
        is_neighbor_vouch: vouch,
      });
      setDone(true);
      await onDone();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return <span className="success">Review submitted.</span>;
  }
  if (!open) {
    return (
      <button className="secondary" onClick={() => setOpen(true)}>
        Leave a review
      </button>
    );
  }
  return (
    <form onSubmit={submit} style={{ flexBasis: "100%" }}>
      <label>Rating (1–5)</label>
      <select value={rating} onChange={(event) => setRating(event.target.value)}>
        {[1, 2, 3, 4, 5].map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <label>Comment (optional)</label>
      <textarea
        rows="2"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={vouch}
          onChange={(event) => setVouch(event.target.checked)}
        />
        Add a neighbor vouch
      </label>
      <div className="actions">
        <button type="submit" disabled={busy}>
          {busy ? "Submitting…" : "Submit review"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => setOpen(false)}
        >
          Close
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
    </form>
  );
}

export default function Orders({ role }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setOrders(await api.listOrders());
      setError("");
    } catch (err) {
      setError(describeError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const change = async (order, status) => {
    setBusyId(order.id);
    setError("");
    try {
      await api.updateOrderStatus(order.id, status);
      await load();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusyId(null);
    }
  };

  if (orders === null) {
    return (
      <div className="card">
        <p className="muted">Loading orders…</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>{role === "WORKER" ? "Jobs assigned to you" : "Your orders"}</h2>
      <div className="actions" style={{ marginTop: 0, marginBottom: 12 }}>
        <button className="secondary" onClick={load}>
          Refresh
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {orders.length === 0 ? (
        <p className="muted">No orders yet.</p>
      ) : (
        orders.map((order) => (
          <div className="list-item" key={order.id}>
            <h3>
              {order.booking_type} <span className="badge">{order.status}</span>
            </h3>
            <p className="muted">
              {role === "WORKER"
                ? `Customer: ${order.customer_name}`
                : `Worker: ${order.worker_name}`}
            </p>
            <p className="muted">
              Total ₹{order.total_amount}
              {order.item_count ? ` · ${order.item_count} item(s)` : ""}
              {order.scheduled_for
                ? ` · ${new Date(order.scheduled_for).toLocaleString()}`
                : ""}
            </p>
            <div className="actions">
              {nextActions(order, role).map((action) => (
                <button
                  key={action.status}
                  disabled={busyId === order.id}
                  onClick={() => change(order, action.status)}
                >
                  {action.label}
                </button>
              ))}
              {role === "CUSTOMER" && order.status === "COMPLETED" ? (
                <ReviewForm order={order} onDone={load} />
              ) : null}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
