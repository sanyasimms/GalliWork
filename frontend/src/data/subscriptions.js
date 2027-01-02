// Mock recurring service subscriptions (PRD section 5.7).
export const SUBSCRIPTIONS = [
  {
    id: "SUB-501", customer: "Aarav Sharma", customerId: "c1",
    workerId: "w1", service: "Steam ironing", schedule: "every 2 days",
    startDate: "2026-10-01", status: "active", skipNext: false,
    nextRun: "2026-10-02T09:00:00Z", preferredTime: "Morning", note: "Two shirts per cycle.",
  },
  {
    id: "SUB-502", customer: "Priya Nair", customerId: "c2",
    workerId: "w4", service: "Electrical repairs", schedule: "every 3 days",
    startDate: "2026-09-15", status: "active", skipNext: false,
    nextRun: "2026-10-01T14:00:00Z", preferredTime: "Afternoon", note: "Fan servicing.",
  },
  {
    id: "SUB-503", customer: "Rohan Mehta", customerId: "c3",
    workerId: "w7", service: "AC servicing", schedule: "weekly",
    startDate: "2026-08-01", status: "paused", skipNext: false,
    nextRun: "2026-12-21T10:00:00Z", preferredTime: "Morning", note: "Paused for the season.",
  },
  {
    id: "SUB-504", customer: "Ishita Rao", customerId: "c4",
    workerId: "w5", service: "Daily cleaning", schedule: "every 2 days",
    startDate: "2026-05-01", status: "cancelled", skipNext: false,
    nextRun: null, preferredTime: "Morning", note: "Cancelled by customer.",
  },
];

export function getSubscription(id) {
  return SUBSCRIPTIONS.find((s) => s.id === id) || null;
}
