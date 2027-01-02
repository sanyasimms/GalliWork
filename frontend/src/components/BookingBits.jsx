import React from "react";
import Badge from "./ui/Badge";
import { getCategory } from "../data/categories";

// Job lifecycle: REQUESTED → ACCEPTED → ON_THE_WAY → IN_PROGRESS → COMPLETED
// (stored values are lowercase; "pending" is the stored form of REQUESTED)
export const BOOKING_STATUS_TONE = {
  pending: "amber",
  accepted: "blue",
  "on-the-way": "blue",
  "in-progress": "teal",
  completed: "green",
  cancelled: "gray",
  declined: "red",
};

export const BOOKING_STATUS_LABEL = {
  pending: "Requested",
  accepted: "Accepted",
  "on-the-way": "On the way",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
};

export const ACTIVE_STATUSES = ["pending", "accepted", "on-the-way", "in-progress"];
export const OPEN_STATUSES = ["pending", "accepted"];
export const NEXT_STATUS = {
  pending: "accepted",
  accepted: "on-the-way",
  "on-the-way": "in-progress",
  "in-progress": "completed",
};
export const NEXT_LABEL = {
  accepted: "Mark accepted",
  "on-the-way": "I'm on the way",
  "in-progress": "Start job",
  completed: "Mark completed",
};

export function BookingStatusBadge({ status }) {
  return <Badge tone={BOOKING_STATUS_TONE[status] || "gray"}>{BOOKING_STATUS_LABEL[status] || status}</Badge>;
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
