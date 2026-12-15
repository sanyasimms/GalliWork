import React from "react";
import Badge from "./ui/Badge";
import { getCategory } from "../data/categories";

export const BOOKING_STATUS_TONE = {
  pending: "amber",
  accepted: "blue",
  "in-progress": "teal",
  completed: "green",
  cancelled: "gray",
  declined: "red",
};

export function BookingStatusBadge({ status }) {
  return <Badge tone={BOOKING_STATUS_TONE[status] || "gray"}>{status}</Badge>;
}

export function CategoryName({ id }) {
  const cat = getCategory(id);
  return <span>{cat ? cat.name : id}</span>;
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}
