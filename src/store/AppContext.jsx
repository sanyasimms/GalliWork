import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { WORKERS } from "../data/workers";
import { BOOKINGS } from "../data/bookings";
import { SUBSCRIPTIONS } from "../data/subscriptions";
import { REVIEWS } from "../data/reviews";
import { NOTIFICATIONS } from "../data/notifications";
import { CHAT_MESSAGES } from "../data/chat";
import { CATEGORIES, saveCategories, isCategoryActive } from "../data/categories";
import { LOCALITIES, getLocality } from "../data/localities";
import { maskIdNumber } from "../components/IdentityProofForm";

export const DEMO = { customerId: "c1", workerId: "w1" };

export const ROLES = ["customer", "worker", "admin"];

export const DEMO_USERS = {
  customer: { id: "c1", role: "customer", name: "Aarav Sharma", phone: "+91 90000 00001" },
  worker: { id: "w1", role: "worker", name: "Ramesh Yadav", phone: "+91 98765 43210" },
  admin: { id: "admin", role: "admin", name: "GalliWork Admin", phone: "admin@galliwork.local" },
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
  const [accountStatus, setAccountStatusState] = useState(() => load("gw-accounts", {}));
  const [moderationLog, setModerationLog] = useState(() => load("gw-moderation", []));
  const [profile, setProfile] = useState(() => load("gw-profile", null));
  const [users, setUsers] = useState(() => {
    const stored = load("gw-users", []);
    const merged = [...stored];
    Object.values(DEMO_USERS).forEach((d) => {
      const i = merged.findIndex((u) => u.id === d.id);
      if (i === -1) merged.push(d);
      else merged[i] = { ...merged[i], role: merged[i].role || d.role };
    });
    return merged.length ? merged : Object.values(DEMO_USERS);
  });
  const [session, setSession] = useState(() => load("gw-session", null));
  const [customPlaces, setCustomPlaces] = useState(() => load("gw-places", []));
  const [savedAddresses, setSavedAddresses] = useState(() => load("gw-addresses", []));
  const [activeAddressId, setActiveAddressId] = useState(() => load("gw-active-address", null));
  // Worker working locations — separate book from customer saved addresses.
  const [workLocations, setWorkLocations] = useState(() => load("gw-worklocs", []));
  const [cart, setCart] = useState(() => load("gw-cart", []));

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
  useEffect(() => save("gw-accounts", accountStatus), [accountStatus]);
  useEffect(() => save("gw-moderation", moderationLog), [moderationLog]);
  useEffect(() => save("gw-profile", profile), [profile]);
  useEffect(() => save("gw-users", users), [users]);
  useEffect(() => save("gw-session", session), [session]);
  useEffect(() => save("gw-places", customPlaces), [customPlaces]);
  useEffect(() => save("gw-addresses", savedAddresses), [savedAddresses]);
  useEffect(() => save("gw-active-address", activeAddressId), [activeAddressId]);
  useEffect(() => save("gw-worklocs", workLocations), [workLocations]);
  useEffect(() => save("gw-cart", cart), [cart]);

  // ---------- selectors ----------
  const getWorker = (id) => workers.find((w) => w.id === id) || null;
  const getBooking = (id) => bookings.find((b) => b.id === id) || null;
  const getSubscription = (id) => subscriptions.find((s) => s.id === id) || null;
  const workerVouches = (id) => vouches[id] || 0;

  // ---------- places (built-in localities + user-added map pins) ----------
  const allPlaces = useMemo(() => [...LOCALITIES, ...customPlaces], [customPlaces]);
  const getPlace = (id) => getLocality(id) || customPlaces.find((p) => p.id === id) || null;

  const addCustomPlace = (place) => {
    const p = { id: `place-${Date.now().toString(36)}`, type: "custom", ...place };
    setCustomPlaces((prev) => [...prev, p]);
    return p;
  };
  const removeCustomPlace = (id) =>
    setCustomPlaces((prev) => prev.filter((p) => p.id !== id));

  // ---------- saved service addresses (Swiggy-style) ----------
  const activeAddress = useMemo(
    () => savedAddresses.find((a) => a.id === activeAddressId) || null,
    [savedAddresses, activeAddressId]
  );

  const saveAddress = (addr) => {
    const record = {
      id: addr.id || `addr-${Date.now().toString(36)}`,
      label: addr.label || "Other",
      receiverName: addr.receiverName || "",
      phone: addr.phone || "",
      flat: addr.flat || "",
      floor: addr.floor || "",
      building: addr.building || "",
      street: addr.street || "",
      locality: addr.locality || "",
      city: addr.city || "",
      state: addr.state || "",
      pincode: addr.pincode || "",
      landmark: addr.landmark || "",
      gate: addr.gate || "",
      directions: addr.directions || "",
      name: addr.name || "",
      address: addr.address || "",
      lat: addr.lat ?? null,
      lng: addr.lng ?? null,
    };
    setSavedAddresses((prev) => {
      const i = prev.findIndex((a) => a.id === record.id);
      if (i === -1) return [...prev, record];
      const next = [...prev];
      next[i] = record;
      return next;
    });
    return record;
  };

  const deleteAddress = (id) => {
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
    if (activeAddressId === id) setActiveAddressId(null);
  };

  const setActiveAddress = (id) => setActiveAddressId(id);

  // ---------- worker working locations ----------
  // Same address shape as savedAddresses plus worker-specific fields:
  // isPrimary, public (shop address OK to show), radiusKm (service radius).
  const saveWorkLocation = (loc) => {
    const record = {
      ...loc,
      id: loc.id || `wl-${Date.now().toString(36)}`,
      isPrimary: loc.isPrimary ?? false,
      public: loc.public ?? false,
      radiusKm: loc.radiusKm ?? 5,
    };
    setWorkLocations((prev) => {
      const i = prev.findIndex((x) => x.id === record.id);
      const next = i === -1 ? [...prev, record] : prev.map((x) => (x.id === record.id ? record : x));
      // First location becomes primary automatically.
      if (!next.some((x) => x.isPrimary)) {
        const j = next.findIndex((x) => x.id === record.id);
        if (j > -1) next[j] = { ...next[j], isPrimary: true };
      }
      return next;
    });
    return record;
  };

  const deleteWorkLocation = (id) =>
    setWorkLocations((prev) => {
      const next = prev.filter((x) => x.id !== id);
      if (!next.some((x) => x.isPrimary) && next.length) next[0] = { ...next[0], isPrimary: true };
      return next;
    });

  const setPrimaryWorkLocation = (id) =>
    setWorkLocations((prev) => prev.map((x) => ({ ...x, isPrimary: x.id === id })));

  const updateWorkLocation = (id, patch) =>
    setWorkLocations((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // ---------- customer service cart (multi-vendor) ----------
  // Each line = one booking request for a specific worker + service.
  // key = `${workerId}|${service}` prevents accidental duplicates; qty adds up.
  const addToCart = ({ workerId, service, categoryId, qty = 1 }) => {
    const key = `${workerId}|${service}`;
    setCart((prev) => {
      const i = prev.findIndex((x) => x.key === key);
      if (i > -1) {
        const next = [...prev];
        next[i] = { ...next[i], qty: next[i].qty + qty };
        return next;
      }
      return [...prev, { key, workerId, service, categoryId, qty, addedAt: Date.now() }];
    });
    return key;
  };

  const updateCartItem = (key, patch) =>
    setCart((prev) => prev.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const removeCartItem = (key) => setCart((prev) => prev.filter((x) => x.key !== key));

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((s, x) => s + (x.qty || 1), 0);

  // ---------- booking actions ----------
  // Sequence ref: bookings.length is stale inside a single checkout loop that
  // creates several bookings at once, which would mint duplicate ids.
  const bookingSeq = useRef(
    Math.max(0, ...bookings.map((b) => (parseInt(String(b.id).replace(/\D/g, ""), 10) || 0) - 2400))
  );

  const updateBooking = (id, patch) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBooking = (data) => {
    bookingSeq.current += 1;
    const id = `BW-${2400 + bookingSeq.current}`;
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

  const respondToReview = (id, response) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, response } : r)));
  };

  const resolveReport = (id, status, note) => {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status, resolutionNote: note || r.resolutionNote } : r)));
    if (status !== "open") {
      logModeration({ actor: "admin", action: `report-${status}`, targetId: id, detail: note || "" });
    }
  };

  const logModeration = (entry) => {
    setModerationLog((prev) => [{ id: `mod${prev.length + 1}`, time: new Date().toISOString(), ...entry }, ...prev]);
  };

  const setAccountStatus = (userId, status) => {
    setAccountStatusState((prev) => ({ ...prev, [userId]: status }));
    logModeration({ actor: "admin", action: `account-${status}`, targetId: userId });
  };
  const accountState = (userId) => accountStatus[userId] || "active";

  // ---------- category management (backed by data/categories store) ----------
  const updateCategoryStore = (fn) => {
    saveCategories(fn(CATEGORIES.map((c) => ({ ...c, services: [...(c.services || [])] }))));
  };

  const toggleCategory = (id) => {
    updateCategoryStore((list) => list.map((c) => (c.id === id ? { ...c, active: !(c.active !== false) } : c)));
  };

  const addCategory = (data) => {
    const id = data.id || data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    updateCategoryStore((list) => [...list, { active: true, icon: "sparkles", rateUnit: "per task", services: [], description: "", ...data, id }]);
    return id;
  };

  const updateCategory = (id, patch) => {
    updateCategoryStore((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const isCategoryActiveFn = (id) => isCategoryActive(id);

  // ---------- auth (mock: phone + OTP, persisted locally) ----------
  const authUser = users.find((u) => u.id === session) || null;

  // Identity used for bookings/subscriptions/dashboards.
  // Registered users act as themselves; everyone else falls back to demo accounts.
  const myCustomerId = authUser?.role === "customer" ? authUser.id : DEMO.customerId;
  const myWorkerId = (authUser && workers.find((w) => w.userId === authUser.id)?.id) || DEMO.workerId;
  const myWorker = getWorker(myWorkerId);

  const phoneDigits = (p) => (p || "").replace(/\D/g, "").slice(-10);

  const findUserByPhone = (phone) => {
    const d = phoneDigits(phone);
    return users.find((u) => phoneDigits(u.phone) === d) || null;
  };

  const register = ({ role: userRole, name, phone }) => {
    const digits = phoneDigits(phone);
    const existing = users.find((u) => phoneDigits(u.phone) === digits);
    if (existing) return { user: existing, isNew: false };
    const user = {
      id: `u${Date.now().toString(36)}`,
      role: userRole,
      name: name.trim(),
      phone: `+91 ${digits}`,
      createdAt: new Date().toISOString(),
    };
    setUsers((prev) => [...prev, user]);
    setSession(user.id);
    return { user, isNew: true };
  };

  const login = (phone) => {
    const user = findUserByPhone(phone);
    if (user) setSession(user.id);
    return user;
  };

  const logout = () => setSession(null);

  // Labelled demo authentication — lets each portal be explored without OTP.
  // Replaced by real JWT login when the backend lands.
  const demoLogin = (userRole) => {
    const demo = DEMO_USERS[userRole];
    if (!demo) return null;
    setUsers((prev) => (prev.some((u) => u.id === demo.id) ? prev : [...prev, demo]));
    setSession(demo.id);
    return demo;
  };

  const registerWorkerProfile = ({ name, phone, categories, rate, rateUnit, locality, about, identityProof, serviceMode, workLocs }) => {
    const { user } = register({ role: "worker", name, phone });
    const seed = user.id;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    // Primary working location drives public locality, coords and radius.
    const primary = (workLocs || []).find((l) => l.isPrimary) || (workLocs || [])[0] || null;
    const localityId = primary?.locality
      ? LOCALITIES.find((l) => l.name.toLowerCase() === String(primary.locality).toLowerCase())?.id || primary.locality
      : null;
    const worker = {
      id: `w-${seed}`,
      userId: user.id,
      name: user.name,
      phone: user.phone,
      categories: categories || [],
      services: [],
      rate: Number(rate) || 200,
      rateUnit: rateUnit || "per task",
      rating: 0,
      reviewCount: 0,
      availability: "offline",
      verified: false,
      identityVerified: false,
      verificationRejection: null,
      identityProof: identityProof?.number
        ? {
            type: identityProof.type || "Aadhaar",
            maskedNumber: maskIdNumber(identityProof.number),
            photoName: identityProof.photoName || "",
            submittedAt: new Date().toISOString(),
          }
        : null,
      location: localityId || locality || "indiranagar",
      serviceMode: serviceMode || "visit",
      // Real coords only when the working location has them — never faked.
      lat: primary?.lat ?? null,
      lng: primary?.lng ?? null,
      distanceKm: 1 + (h % 40) / 10, // coarse fallback when customer has no precise address
      hours: { start: "09:00", end: "18:00" },
      radiusKm: primary?.radiusKm ?? 5,
      pin: { available: false, landmark: "" },
      shop: null,
      tags: [],
      about: about || "",
      joined: new Date().toISOString().slice(0, 10),
    };
    setWorkers((prev) => [...prev, worker]);
    // Persist the working locations collected during signup, tagged to this worker.
    (workLocs || []).forEach((l) => saveWorkLocation({ ...l, workerId: worker.id }));
    return { user, worker };
  };

  const value = useMemo(
    () => ({
      workers, bookings, subscriptions, reviews, notifications, chatMessages,
      favourites, locations, vouches, reports, role, setRole,
      users, session, authUser, register, login, logout, registerWorkerProfile, findUserByPhone,
      myCustomerId, myWorkerId, myWorker,
      demoLogin,
      currentUser: authUser || DEMO_USERS[role] || DEMO_USERS.customer,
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
      updateWorker, verifyWorker, addSubscription, moderateReview, respondToReview, resolveReport,
      toggleCategory, isCategoryActive: isCategoryActiveFn, addCategory, updateCategory,
      accountStatus, accountState, setAccountStatus, moderationLog, logModeration,
      profile, setProfile,
      customPlaces, allPlaces, getPlace, addCustomPlace, removeCustomPlace,
      savedAddresses, activeAddress, activeAddressId, saveAddress, deleteAddress, setActiveAddress,
      workLocations, saveWorkLocation, deleteWorkLocation, setPrimaryWorkLocation, updateWorkLocation,
      cart, cartCount, addToCart, updateCartItem, removeCartItem, clearCart,
    }),
    [workers, bookings, subscriptions, reviews, notifications, chatMessages, favourites, locations, vouches, reports, role, activeLocality, accountStatus, moderationLog, profile, users, session, authUser, customPlaces, allPlaces, savedAddresses, activeAddressId, workLocations, cart]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
