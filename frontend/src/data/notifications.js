// Mock notifications.
export const NOTIFICATIONS = [
  { id: "n1", for: "c1", kind: "booking", title: "Booking confirmed", body: "BW-2401 · Steam ironing · 4 Sep, 10:00-11:00.", time: "2026-09-02T10:15:00Z", read: true },
  { id: "n2", for: "c1", kind: "payment", title: "Payment received", body: "BW-2401 paid via UPI.", time: "2026-09-04T09:00:00Z", read: true },
  { id: "n3", for: "w1", kind: "booking", title: "New booking request", body: "BW-2401 · Steam ironing · 4 Sep, 10:00-11:00.", time: "2026-09-02T10:15:00Z", read: false },
  { id: "n4", for: "w1", kind: "review", title: "New review", body: "Meera K gave you 4 stars.", time: "2026-10-11T12:00:00Z", read: false },
  { id: "n5", for: "c4", kind: "subscription", title: "Subscription active", body: "SUB-504 · Daily cleaning · every 2 days.", time: "2026-05-01T08:00:00Z", read: true },
  { id: "n6", for: "c2", kind: "payment", title: "Payment pending", body: "BW-2402 is unpaid. Pay directly via UPI or cash.", time: "2026-10-01T09:05:00Z", read: false },
  { id: "n7", for: "w4", kind: "request", title: "New request", body: "BW-2402 · Switches & fans repair · 5 Oct, 14:00-15:00.", time: "2026-10-01T09:05:00Z", read: false },
  { id: "n8", for: "admin", kind: "report", title: "New report", body: "A suspicious worker report was filed.", time: "2026-12-13T15:00:00Z", read: false },
];

export function getNotifications(forUser) {
  if (forUser === "admin") return NOTIFICATIONS.filter((n) => n.for === "admin");
  if (forUser) return NOTIFICATIONS.filter((n) => n.for === forUser);
  return [];
}
