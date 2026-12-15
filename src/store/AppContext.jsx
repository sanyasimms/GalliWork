import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { WORKERS } from "../data/workers";
import { BOOKINGS } from "../data/bookings";
import { SUBSCRIPTIONS } from "../data/subscriptions";
import { REVIEWS } from "../data/reviews";
import { NOTIFICATIONS } from "../data/notifications";
import { CHAT_MESSAGES } from "../data/chat";
import { CATEGORIES } from "../data/categories";

export const DEMO = { customerId: "c1", workerId: "w1" };

export const ROLES = ["customer", "worker", "admin"];

export const DEMO_USERS = {
  customer: { id: "c1", name: "Aarav Sharma", phone: "+91 90000 00001" },
  worker: { id: "w1", name: "Ramesh Yadav", phone: "+91 98765 43210" },
  admin: { id: "admin", name: "GalliWork Admin", phone: "admin@galliwork.local" },
};

const AppContext = createContext(null);

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable; ignore */
  }
}

export function AppProvider({ children }) {
  const [workers, setWorkers] = useState(() => load("gw-workers", WORKERS));
  const [bookings, setBookings] = useState(() => load("gw-bookings", BOOKINGS));
  const [subscriptions, setSubscriptions] = useState(() => load("gw-subscriptions", SUBSCRIPTIONS));
  const [reviews, setReviews] = useState(() => load("gw-reviews", REVIEWS));
  const [notifications, setNotifications] = useState(() => load("gw-notifications", NOTIFICATIONS));
  const [chatMessages, setChatMessages] = useState(() => load("gw-chat", CHAT_MESSAGES));
  const [favourites, setFavourites] = useState(() => load("gw-favourites", ["w4"]));
  const [locations, setLocations] = useState(() => load("gw-locations", ["hostel1"]));
  const [vouches, setVouches] = useState(() => load("gw-vouches", { w1: 12, w4: 9, w7: 5 }));
  const [reports, setReports] = useState(() => load("gw-reports", []));
  const [role, setRole] = useState(() => {
    const saved = load("gw-role", "customer");
    return ROLES.includes(saved) ? saved : "customer";
  });
  const [activeLocality, setActiveLocality] = useState(() => load("gw-locality", "indiranagar"));
  const [categoryStatus, setCategoryStatus] = useState(() => {
    const saved = load("gw-category-status", {});
    return Object.fromEntries(CATEGORIES.map((c) => [c.id, saved[c.id] ?? { active: true }]));
  });
  const [profile, setProfile] = useState(() => load("gw-profile", null));

  useEffect(() => save("gw-workers", workers), [workers]);
  useEffect(() => save("gw-bookings", bookings), [bookings]);
  useEffect(() => save("gw-subscriptions", subscriptions), [subscriptions]);
  useEffect(() => save("gw-reviews", reviews), [reviews]);
  useEffect(() => save("gw-notifications", notifications), [notifications]);
  useEffect(() => save("gw-chat", chatMessages), [chatMessages]);
  useEffect(() => save("gw-favourites", favourites), [favourites]);
  useEffect(() => save("gw-locations", locations), [locations]);
  useEffect(() => save("gw-vouches", vouches), [vouches]);
  useEffect(() => save("gw-reports", reports), [reports]);
  useEffect(() => save("gw-role", role), [role]);
  useEffect(() => save("gw-locality", activeLocality), [activeLocality]);
  useEffect(() => save("gw-category-status", categoryStatus), [categoryStatus]);
  useEffect(() => save("gw-profile", profile), [profile]);

  // ---------- selectors ----------
  const getWorker = (id) => workers.find((w) => w.id === id) || null;
  const getBooking = (id) => bookings.find((b) => b.id === id) || null;
  const getSubscription = (id) => subscriptions.find((s) => s.id === id) || null;
  const workerVouches = (id) => vouches[id] || 0;

  // ---------- booking actions ----------
  const updateBooking = (id, patch) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBooking = (data) => {
    const id = `BW-${2400 + bookings.length + 1}`;
    const booking = {
      id,
      status: "pending",
      payment: { method: "UPI", status: "unpaid", amount: 0 },
      microTask: null,
      scheduled: null,
      ...data,
    };
    setBookings((prev) => [booking, ...prev]);
    return booking;
  };

  const setBookingStatus = (id, status) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
  };

  const recordPayment = (id, method) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === id
          ? { ...b, payment: { method, status: "paid", amount: b.price || 0 } }
          : b
      )
    );
  };

  // ---------- subscription actions ----------
  const toggleSubscriptionPause = (id) => {
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "active" ? "paused" : "active", skipNext: false }
          : s
      )
    );
  };

  const setSubscriptionStatus = (id, status) => {
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
  };

  const skipNextSubscription = (id) => {
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, skipNext: !s.skipNext } : s))
    );
  };

  // ---------- favourites / locations / vouches / reports ----------
  const toggleFavourite = (id) => {
    setFavourites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleLocation = (id) => {
    setLocations((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const vouchWorker = (id) => {
    setVouches((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const addReport = (data) => {
    setReports((prev) => [{ id: `RP-${1000 + prev.length + 1}`, ...data }, ...prev]);
  };

  // ---------- worker availability / pin ----------
  const setWorkerAvailability = (id, availability) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, availability } : w)));
  };

  const updateWorkerPin = (id, patch) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, pin: { ...w.pin, ...patch } } : w)));
  };

  // ---------- reviews / chat / notifications ----------
  const addReview = (data) => {
    setReviews((prev) => [{ id: `r${prev.length + 1}`, ...data }, ...prev]);
  };

  const sendChatMessage = (bookingId, text, from) => {
    setChatMessages((prev) => [
      ...prev,
      { id: `m${prev.length + 1}`, bookingId, from, text, time: new Date().toISOString() },
    ]);
  };

  const markNotificationRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = (forUser) => {
    setNotifications((prev) => prev.map((n) => (n.for === forUser ? { ...n, read: true } : n)));
  };

  // ---------- extended actions (Phase 2-4 dashboards) ----------
  const updateWorker = (id, patch) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const verifyWorker = (id, identityVerified) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, identityVerified, verified: identityVerified } : w)));
  };

  const addSubscription = (data) => {
    const id = `SUB-${600 + subscriptions.length + 1}`;
    const nextRun = data.schedule === "weekly"
      ? new Date(Date.now() + 7 * 86400000).toISOString()
      : data.schedule === "every 3 days"
        ? new Date(Date.now() + 3 * 86400000).toISOString()
        : new Date(Date.now() + 2 * 86400000).toISOString();
    const sub = { id, status: "active", skipNext: false, nextRun, ...data };
    setSubscriptions((prev) => [sub, ...prev]);
    return sub;
  };

  const moderateReview = (id, action) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, hidden: action === "hide" } : r)));
  };

  const resolveReport = (id, status) => {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const toggleCategory = (id) => {
    setCategoryStatus((prev) => ({
      ...prev,
      [id]: { ...prev[id], active: !(prev[id]?.active ?? true) },
    }));
  };

  const isCategoryActive = (id) => categoryStatus[id]?.active !== false;

  const value = useMemo(
    () => ({
      workers, bookings, subscriptions, reviews, notifications, chatMessages,
      favourites, locations, vouches, reports, role, setRole,
      currentUser: DEMO_USERS[role] || DEMO_USERS.customer,
      activeLocality, setActiveLocality,
      getWorker, getBooking, getSubscription,
      workerVouches,
      toggleFavourite, isFavourite: (id) => favourites.includes(id),
      toggleLocation, isLocation: (id) => locations.includes(id),
      addBooking, setBookingStatus, updateBooking, recordPayment,
      toggleSubscriptionPause, setSubscriptionStatus, skipNextSubscription,
      setWorkerAvailability, updateWorkerPin,
      addReview, vouchWorker, addReport,
      sendChatMessage, markNotificationRead, markAllNotificationsRead,
      updateWorker, verifyWorker, addSubscription, moderateReview, resolveReport,
      toggleCategory, isCategoryActive, profile, setProfile,
    }),
    [workers, bookings, subscriptions, reviews, notifications, chatMessages, favourites, locations, vouches, reports, role, activeLocality, categoryStatus, profile]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
