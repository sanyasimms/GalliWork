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
import { authApi, catalogApi, addressesApi, cartApi, bookingsApi, workersApi, notificationsApi, chatApi, getToken, setToken } from "../lib/api";
import { serviceModeToBackend, serviceModeToFrontend } from "../lib/workers";

export const DEMO = { customerId: "c1", workerId: "w1" };

export const ROLES = ["customer", "worker", "admin"];

export const DEMO_USERS = {
  customer: { id: "c1", role: "customer", name: "Aarav Sharma", phone: "+91 90000 00001" },
  worker: { id: "w1", role: "worker", name: "Ramesh Yadav", phone: "+91 98765 43210" },
  admin: { id: "admin", role: "admin", name: "GalliWork Admin", phone: "admin@galliwork.local" },
};

// Backend customer address -> frontend address shape (UI-compatible).
function mapApiAddress(a) {
  const parts = [a.house_flat_room, a.building, a.floor, a.street, a.locality, a.landmark].filter(Boolean).join(", ");
  return {
    id: a.id,
    label: a.label || "Other",
    receiverName: "", phone: "",
    flat: a.house_flat_room || "", floor: a.floor || "", building: a.building || "",
    street: a.street || "", locality: a.locality || "", city: a.city || "",
    state: a.state || "", pincode: a.pincode || "", landmark: a.landmark || "",
    gate: "", directions: a.instructions || "",
    name: a.label || "", address: [parts, a.city, a.state, a.pincode].filter(Boolean).join(", "),
    lat: a.latitude ?? null, lng: a.longitude ?? null,
    isDefault: !!a.is_default, _api: true,
  };
}
function toApiAddress(addr) {
  return {
    label: addr.label || "Other",
    house_flat_room: addr.flat || null,
    building: addr.building || null,
    floor: addr.floor || null,
    street: addr.street || null,
    locality: addr.locality || null,
    landmark: addr.landmark || null,
    instructions: addr.directions || null,
    city: addr.city || "",
    state: addr.state || "",
    pincode: addr.pincode || null,
    latitude: addr.lat ?? null,
    longitude: addr.lng ?? null,
    is_default: !!addr.isDefault,
  };
}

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
  // Legacy demo sessions are dead — only backend JWTs authenticate.
  // gw-session is cleared once on load so stale demo logins can't revive.
  const [session, setSession] = useState(null);
  const [customPlaces, setCustomPlaces] = useState(() => load("gw-places", []));
  const [savedAddresses, setSavedAddresses] = useState(() => load("gw-addresses", []));
  const [activeAddressId, setActiveAddressId] = useState(() => load("gw-active-address", null));
  // Worker working locations — separate book from customer saved addresses.
  const [workLocations, setWorkLocations] = useState(() => load("gw-worklocs", []));
  const [cart, setCart] = useState(() => load("gw-cart", []));
  // Real backend auth state — JWT in localStorage, user hydrated via /auth/me.
  const [apiUser, setApiUser] = useState(null);
  const [apiReady, setApiReady] = useState(false);
  // Public catalog (categories + services) from the backend — fetched once.
  const [catalog, setCatalog] = useState({ status: "idle", categories: [], services: [], error: null });

  // Purge legacy demo-session keys once — they must never authenticate again.
  useEffect(() => {
    try {
      ["gw-session", "gw-users", "gw-workers", "gw-bookings", "gw-subscriptions", "gw-reviews",
       "gw-notifications", "gw-chat", "gw-favourites", "gw-locations", "gw-vouches", "gw-reports",
       "gw-accounts", "gw-moderation", "gw-profile", "gw-places", "gw-addresses",
       "gw-active-address", "gw-worklocs", "gw-cart"].forEach((k) => localStorage.removeItem(k));
    } catch { /* storage unavailable */ }
  }, []);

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

  // ---------- saved service addresses ----------
  // API-backed when a real customer is logged in; local demo data otherwise.
  const [apiAddresses, setApiAddresses] = useState(null); // null = not fetched
  const [apiAddrError, setApiAddrError] = useState(null);
  const isApiCustomer = !!apiUser && apiUser.role === "customer";

  const refreshAddresses = async () => {
    if (!isApiCustomer) { setApiAddresses([]); return; }
    try {
      const list = await addressesApi.list();
      setApiAddresses(list.map(mapApiAddress));
      setApiAddrError(null);
    } catch (e) {
      setApiAddrError(e.message || "Could not load addresses");
      setApiAddresses([]);
    }
  };
  useEffect(() => { setApiAddresses(null); if (apiUser) refreshAddresses(); }, [apiUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeAddress = useMemo(() => {
    const list = isApiCustomer ? (apiAddresses || []) : savedAddresses;
    return list.find((a) => a.id === activeAddressId)
        || list.find((a) => a.isDefault)
        || list[0]
        || null;
  }, [savedAddresses, apiAddresses, activeAddressId, isApiCustomer]);

  const saveAddress = async (addr) => {
    if (isApiCustomer) {
      const payload = toApiAddress(addr);
      const saved = addr.id && String(addr.id).includes("-") && addr._api
        ? await addressesApi.update(addr.id, payload)
        : await addressesApi.create(payload);
      await refreshAddresses();
      return mapApiAddress(saved);
    }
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

  const deleteAddress = async (id) => {
    if (isApiCustomer && apiAddresses?.some((a) => a.id === id)) {
      await addressesApi.remove(id);
      await refreshAddresses();
      return;
    }
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
    if (activeAddressId === id) setActiveAddressId(null);
  };

  const setDefaultAddress = async (id) => {
    if (isApiCustomer) {
      await addressesApi.setDefault(id);
      await refreshAddresses();
      setActiveAddressId(id);
      return;
    }
    setSavedAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
    setActiveAddressId(id);
  };

  const setActiveAddress = (id) => setActiveAddressId(id);

  // ---------- API-backed customer cart ----------
  const [apiCart, setApiCart] = useState(null); // null = not fetched
  const [apiCartError, setApiCartError] = useState(null);
  const checkoutKeyRef = useRef(null);

  const refreshCart = async () => {
    if (!isApiCustomer) { setApiCart(null); return; }
    try {
      const res = await cartApi.get();
      setApiCart(res);
      setApiCartError(null);
    } catch (e) {
      setApiCartError(e.message || "Could not load cart");
      setApiCart(null);
    }
  };
  useEffect(() => { setApiCart(null); if (apiUser) refreshCart(); }, [apiUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Backend CartItemResponse -> frontend cart line shape.
  const mapCartItem = (i) => ({
    key: i.id, id: i.id, workerServiceId: i.worker_service_id,
    workerId: i.worker_id, workerName: i.worker_name,
    service: i.service_name, serviceId: i.service_id,
    qty: i.quantity, price: Number(i.unit_price), lineTotal: Number(i.line_total),
    pricingType: i.pricing_type, isAvailable: i.is_available !== false,
    details: i.details || {}, _api: true,
  });

  const apiCartItems = (apiCart?.items || []).map(mapCartItem);

  const apiAddToCart = async ({ workerServiceId, quantity = 1, qty, details }) => {
    const q = quantity ?? qty ?? 1;
    if (!workerServiceId) throw new Error("This service can't be added to the cart right now.");
    await cartApi.add({ worker_service_id: workerServiceId, quantity: q, details });
    await refreshCart();
  };
  const apiUpdateCartItem = async (id, patch) => {
    await cartApi.update(id, { quantity: patch.qty ?? patch.quantity, details: patch.details });
    await refreshCart();
  };
  const apiRemoveCartItem = async (id) => {
    await cartApi.remove(id);
    await refreshCart();
  };
  const apiClearCart = async () => { await cartApi.clear(); await refreshCart(); };

  // Checkout: one order -> per-worker bookings (backend groups). The
  // idempotency key is generated once per checkout *session* and reused on
  // retry so a double-submit can't create duplicate orders.
  const checkoutCart = async ({ addressId, instructions, bookingType = "instant", scheduledFor, paymentMethod = "cash" }) => {
    if (!apiCart?.items?.length) throw new Error("Your cart is empty");
    if (!checkoutKeyRef.current) checkoutKeyRef.current = `ck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const order = await bookingsApi.checkout({
      cart_item_ids: apiCart.items.map((i) => i.id),
      address_id: addressId || null,
      instructions: instructions || null,
      booking_type: bookingType,
      scheduled_for: scheduledFor || null,
      payment_method: paymentMethod,
      idempotency_key: checkoutKeyRef.current,
    });
    checkoutKeyRef.current = null; // success — next checkout gets a fresh key
    await refreshCart();
    return order;
  };

  // ---------- API-backed worker portal ----------
  const [apiWorker, setApiWorker] = useState({ status: "idle", profile: null, services: [], locations: [], bookings: [], error: null });
  const isApiWorker = !!apiUser && apiUser.role === "worker";

  const refreshWorker = async () => {
    if (!isApiWorker) { setApiWorker({ status: "idle", profile: null, services: [], locations: [], bookings: [], error: null }); return; }
    setApiWorker((w) => ({ ...w, status: "loading", error: null }));
    try {
      let profile = null;
      try { profile = await workersApi.myProfile(); } catch (e) { if (e.status !== 404) throw e; }
      if (!profile) { setApiWorker({ status: "ready", profile: null, services: [], locations: [], bookings: [], error: null }); return; }
      const [services, locations, bookings] = await Promise.all([
        workersApi.myServices().catch(() => []),
        workersApi.myLocations().catch(() => []),
        bookingsApi.list().catch(() => []),
      ]);
      setApiWorker({ status: "ready", profile, services, locations, bookings, error: null });
    } catch (e) {
      setApiWorker((w) => ({ ...w, status: "error", error: e.message || "Could not load worker data" }));
    }
  };
  useEffect(() => { refreshWorker(); }, [apiUser?.id, isApiWorker]); // eslint-disable-line react-hooks/exhaustive-deps

  // service_id (catalog UUID) -> name, for joining WorkerService rows.
  const serviceNameById = useMemo(() => {
    const m = {};
    for (const s of catalog.services || []) m[s.id] = s.name;
    return m;
  }, [catalog.services]);

  const workerServicesView = useMemo(
    () => (apiWorker.services || []).map((s) => ({
      ...s, id: s.id, serviceName: serviceNameById[s.service_id] || "Service",
      price: Number(s.price),
    })),
    [apiWorker.services, serviceNameById]
  );

  // Backend booking -> fields the worker pages render.
  const workerBookingsView = useMemo(
    () => (apiWorker.bookings || []).map((b) => ({
      id: b.id,
      bookingNumber: b.booking_number,
      orderNumber: b.order_number,
      customer: b.customer_name,
      customerId: b.customer_id,
      workerId: apiWorker.profile?.id || "",
      status: b.status === "rejected" ? "declined" : b.status,
      rawStatus: b.status,
      type: b.booking_type === "scheduled" ? "scheduled" : "instant",
      scheduledFor: b.scheduled_for,
      date: b.scheduled_for ? String(b.scheduled_for).slice(0, 10) : "ASAP",
      timeSlot: b.scheduled_for ? String(b.scheduled_for).slice(11, 16) : "",
      serviceAddress: b.service_address || "",
      instructions: b.instructions || "",
      notes: b.instructions || "",
      payment: { method: b.payment_method?.toUpperCase() || "", status: b.payment_status || "unpaid" },
      total: Number(b.total_amount),
      price: Number(b.total_amount),
      items: (b.items || []).map((i) => ({ service: i.service_name, price: Number(i.price), qty: i.quantity, lineTotal: Number(i.line_total) })),
      service: (b.items || []).map((i) => i.service_name).join(", "),
      categoryId: "",
      createdAt: b.created_at,
      _api: true,
    })),
    [apiWorker.bookings, apiWorker.profile]
  );

  // WorkerLocationResponse -> WorkLocationsPanel record shape.
  const workerLocationsView = useMemo(
    () => (apiWorker.locations || []).map((l) => ({
      id: l.id,
      name: l.label || "Location",
      label: l.label || "Location",
      building: l.building || "", houseFlatRoom: l.house_flat_room || "",
      floor: l.floor || "", street: l.street || "",
      locality: l.locality || "", city: l.city || "", state: l.state || "",
      pincode: l.pincode || "", landmark: l.landmark || "",
      instructions: l.instructions || "",
      lat: l.latitude ?? null, lng: l.longitude ?? null,
      radiusKm: Number(l.service_radius_km) || 5,
      serviceMode: serviceModeToFrontend(l.service_mode),
      isPrimary: !!l.is_primary,
      public: !!l.is_public,
      isPublic: !!l.is_public,
      _api: true,
    })),
    [apiWorker.locations]
  );

  const workerBookingAction = async (id, action) => {
    const fn = { accept: bookingsApi.accept, reject: bookingsApi.reject, complete: bookingsApi.complete, cancel: bookingsApi.cancel }[action];
    if (!fn) throw new Error("Unknown action");
    await fn(id);
    await refreshWorker();
  };

  const createWorkerProfileApi = async (payload) => { const p = await workersApi.createProfile(payload); await refreshWorker(); return p; };
  const updateWorkerProfileApi = async (payload) => { const p = await workersApi.updateProfile(payload); await refreshWorker(); return p; };
  const addWorkerServiceApi = async (payload) => { const s = await workersApi.addService(payload); await refreshWorker(); return s; };
  const updateWorkerServiceApi = async (id, payload) => { const s = await workersApi.updateService(id, payload); await refreshWorker(); return s; };
  const removeWorkerServiceApi = async (id) => { await workersApi.removeService(id); await refreshWorker(); };
  const addWorkerLocationApi = async (payload) => { const l = await workersApi.addLocation(payload); await refreshWorker(); return l; };
  const updateWorkerLocationApi = async (id, payload) => { const l = await workersApi.updateLocation(id, payload); await refreshWorker(); return l; };
  const removeWorkerLocationApi = async (id) => { await workersApi.deleteLocation(id); await refreshWorker(); };

  // ---------- API-backed customer bookings / notifications / chat ----------
  const [apiCustomer, setApiCustomer] = useState({ status: "idle", bookings: [], notifications: [], convos: [], error: null });
  const isApiCustomerSession = !!apiUser && apiUser.role === "customer";

  const refreshCustomer = async () => {
    if (!isApiCustomerSession) { setApiCustomer({ status: "idle", bookings: [], notifications: [], convos: [], error: null }); return; }
    setApiCustomer((c) => ({ ...c, status: "loading", error: null }));
    try {
      const [bookings, notifs, convos] = await Promise.all([
        bookingsApi.list().catch(() => []),
        notificationsApi.list("?limit=50").catch(() => ({ items: [], unread_count: 0 })),
        chatApi.conversations().catch(() => []),
      ]);
      setApiCustomer({ status: "ready", bookings, notifications: notifs.items || [], convos, error: null });
    } catch (e) {
      setApiCustomer((c) => ({ ...c, status: "error", error: e.message || "Could not load your data" }));
    }
  };
  useEffect(() => { refreshCustomer(); }, [apiUser?.id, isApiCustomerSession]); // eslint-disable-line react-hooks/exhaustive-deps

  // BookingResponse -> customer booking view (fields pages already use).
  const apiBookingsView = useMemo(
    () => (apiCustomer.bookings || []).map((b) => ({
      id: b.id,
      bookingNumber: b.booking_number,
      orderNumber: b.order_number,
      customerId: b.customer_id,
      workerId: b.worker_id,
      workerName: b.worker_name,
      customer: b.customer_name,
      status: b.status === "rejected" ? "declined" : b.status,
      rawStatus: b.status,
      type: b.booking_type === "scheduled" ? "scheduled" : "instant",
      scheduledFor: b.scheduled_for,
      date: b.scheduled_for ? String(b.scheduled_for).slice(0, 10) : "ASAP",
      timeSlot: b.scheduled_for ? String(b.scheduled_for).slice(11, 16) : "",
      serviceAddress: b.service_address || "",
      instructions: b.instructions || "",
      notes: b.instructions || "",
      payment: { method: b.payment_method?.toUpperCase() || "", status: b.payment_status || "unpaid" },
      total: Number(b.total_amount),
      price: Number(b.total_amount),
      items: (b.items || []).map((i) => ({ service: i.service_name, price: Number(i.price), qty: i.quantity, lineTotal: Number(i.line_total) })),
      service: (b.items || []).map((i) => i.service_name).join(", "),
      categoryId: "",
      createdAt: b.created_at,
      _api: true,
    })),
    [apiCustomer.bookings]
  );

  const apiNotificationsView = useMemo(
    () => (apiCustomer.notifications || []).map((n) => ({
      id: n.id,
      for: "customer",
      title: n.title,
      text: n.message,
      message: n.message,
      type: n.type,
      read: !!n.is_read,
      relatedEntityType: n.related_entity_type,
      relatedEntityId: n.related_entity_id,
      createdAt: n.created_at,
      _api: true,
    })),
    [apiCustomer.notifications]
  );

  const apiUnreadNotifs = apiNotificationsView.filter((n) => !n.read).length;

  const notifAction = async (fn, ...args) => { await fn(...args); await refreshCustomer(); };
  const markApiNotifRead = (id) => notifAction(notificationsApi.markRead, id);
  const markAllApiNotifsRead = () => notifAction(notificationsApi.markAllRead);
  const deleteApiNotif = (id) => notifAction(notificationsApi.remove, id);
  const clearApiNotifs = () => notifAction(notificationsApi.clear);

  const cancelApiBooking = async (id) => { await bookingsApi.cancel(id); await refreshCustomer(); };

  // Chat: conversations carry booking_id; messages keyed by booking for UI.
  const [chatState, setChatState] = useState({ convos: [], messages: {}, unread: 0, status: "idle" });
  const refreshChat = async () => {
    if (!isApiCustomerSession && !(apiUser?.role === "worker")) { setChatState({ convos: [], messages: {}, unread: 0, status: "idle" }); return; }
    try {
      const [convos, unread] = await Promise.all([chatApi.conversations(), chatApi.unreadCount().catch(() => ({ unread: 0 }))]);
      setChatState((s) => ({ ...s, convos, unread: unread.unread ?? unread.unread_count ?? 0, status: "ready" }));
    } catch { setChatState((s) => ({ ...s, status: "error" })); }
  };
  useEffect(() => { refreshChat(); }, [apiUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const convoForBooking = (bookingId) => chatState.convos.find((c) => c.booking_id === bookingId) || null;

  const loadChatMessages = async (bookingId) => {
    const convo = convoForBooking(bookingId);
    if (!convo) return [];
    const res = await chatApi.messages(convo.id, "?limit=100");
    const msgs = (res.items || res || []).map((m) => ({
      id: m.id,
      bookingId,
      conversationId: convo.id,
      from: m.sender_id === apiUser?.id ? "customer" : "worker",
      senderId: m.sender_id,
      senderName: m.sender_name || "",
      text: m.content,
      content: m.content,
      read: !!m.read,
      createdAt: m.created_at,
      _api: true,
    }));
    setChatState((s) => ({ ...s, messages: { ...s.messages, [bookingId]: msgs } }));
    return msgs;
  };

  const sendApiChatMessage = async (bookingId, text) => {
    const convo = convoForBooking(bookingId);
    if (!convo) throw new Error("No conversation for this booking");
    await chatApi.send(convo.id, text);
    await loadChatMessages(bookingId);
    await refreshChat();
  };

  const markChatRead = async (bookingId) => {
    const convo = convoForBooking(bookingId);
    if (!convo) return;
    await chatApi.markRead(convo.id);
    await refreshChat();
  };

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

  const logout = () => {
    setSession(null);
    // Also clear any real JWT session — sign-out must end backend auth too.
    setToken(null);
    setApiUser(null);
    setApiAddresses(null);
    setActiveAddressId(null);
    setApiCart(null);
    setApiWorker({ status: "idle", profile: null, services: [], locations: [], bookings: [], error: null });
    setChatState({ convos: [], messages: {}, unread: 0, status: "idle" });
  };

  // ---------- real backend auth (JWT) ----------
  // Hydrate the current user from /auth/me whenever a token exists —
  // survives refresh; clears token on 401.
  useEffect(() => {
    let alive = true;
    if (!getToken()) { setApiReady(true); return; }
    authApi.me()
      .then((u) => { if (alive) setApiUser(u); })
      .catch((e) => { if (alive && e.status === 401) setToken(null); })
      .finally(() => { if (alive) setApiReady(true); });
    return () => { alive = false; };
  }, []);

  const loginApi = async (identifier, password) => {
    const res = await authApi.login({ identifier, password });
    setToken(res.access_token);
    const me = await authApi.me();
    setApiUser(me);
    return me;
  };

  const registerApi = async ({ full_name, phone, email, password, role: userRole }) => {
    await authApi.register({ full_name, phone, email, password, role: userRole });
    return loginApi(phone, password);
  };

  const logoutApi = () => {
    setToken(null);
    setApiUser(null);
    setSession(null);
    setApiAddresses(null);
    setActiveAddressId(null);
  };

  // ---------- public catalog (categories + services) ----------
  // Backend -> frontend shape: category.slug becomes the frontend id,
  // services are grouped by category_id into the `services` name list the
  // UI already expects. No mock fallback — errors surface to the UI.
  const VISIT_CATEGORIES = new Set(["plumbers", "electricians", "act", "ro", "appliance"]);
  const refreshCatalog = async () => {
    setCatalog((c) => ({ ...c, status: "loading", error: null }));
    try {
      const [cats, svcs] = await Promise.all([catalogApi.categories(), catalogApi.services("?limit=200")]);
      const byCat = {};
      for (const s of svcs) (byCat[s.category_id] ||= []).push(s.name);
      const categories = cats.map((c) => ({
        id: c.slug,
        name: c.name,
        icon: c.icon || "grid",
        description: c.description || "",
        services: (byCat[c.id] || []).filter(Boolean),
        rateUnit: VISIT_CATEGORIES.has(c.slug) ? "per visit" : "per task",
        active: c.is_active !== false,
        _uuid: c.id,
      }));
      setCatalog({ status: "ready", categories, services: svcs, error: null });
    } catch (e) {
      setCatalog((c) => ({ ...c, status: "error", error: e.message || "Could not load services" }));
    }
  };
  useEffect(() => { refreshCatalog(); }, []);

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
      loginApi, registerApi, logoutApi, apiUser, apiReady,
      catalog, catalogCategories: catalog.categories, catalogStatus: catalog.status, catalogError: catalog.error, refreshCatalog,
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
      addressList: isApiCustomer ? (apiAddresses || []) : savedAddresses,
      apiAddrLoading: isApiCustomer && apiAddresses === null,
      apiAddrError,
      savedAddresses: isApiCustomer ? (apiAddresses || []) : savedAddresses, activeAddress, activeAddressId, saveAddress, deleteAddress, setActiveAddress, setDefaultAddress,
      workLocations, saveWorkLocation, deleteWorkLocation, setPrimaryWorkLocation, updateWorkLocation,
      cart: isApiCustomer ? apiCartItems : cart,
      apiCartLoading: isApiCustomer && apiCart === null,
      apiCartError,
      cartCount: isApiCustomer ? apiCartItems.reduce((s, x) => s + (x.qty || 0), 0) : cartCount,
      addToCart: isApiCustomer ? apiAddToCart : addToCart,
      updateCartItem: isApiCustomer ? apiUpdateCartItem : updateCartItem,
      removeCartItem: isApiCustomer ? apiRemoveCartItem : removeCartItem,
      clearCart: isApiCustomer ? apiClearCart : clearCart,
      checkoutCart, refreshCart, isApiCustomer, apiCartTotal: Number(apiCart?.total || 0),
      // worker portal (API)
      isApiWorker, apiWorker, apiWorkerStatus: apiWorker.status, apiWorkerError: apiWorker.error,
      apiWorkerProfile: apiWorker.profile, workerServices: workerServicesView, workerLocations: workerLocationsView,
      workerBookings: workerBookingsView, refreshWorker,
      workerBookingAction, createWorkerProfileApi, updateWorkerProfileApi,
      addWorkerServiceApi, updateWorkerServiceApi, removeWorkerServiceApi,
      addWorkerLocationApi, updateWorkerLocationApi, removeWorkerLocationApi,
      // customer bookings / notifications / chat (API)
      isApiCustomerSession, apiCustomerStatus: apiCustomer.status, apiCustomerError: apiCustomer.error,
      apiBookings: apiBookingsView, apiNotifications: apiNotificationsView, apiUnreadNotifs,
      refreshCustomer, cancelApiBooking,
      markApiNotifRead, markAllApiNotifsRead, deleteApiNotif, clearApiNotifs,
      chatState, refreshChat, convoForBooking, loadChatMessages, sendApiChatMessage, markChatRead,
    }),
    [workers, bookings, subscriptions, reviews, notifications, chatMessages, favourites, locations, vouches, reports, role, activeLocality, accountStatus, moderationLog, profile, users, session, authUser, customPlaces, allPlaces, savedAddresses, activeAddressId, workLocations, cart, apiUser, apiReady, catalog, apiAddresses, apiAddrError, isApiCustomer, apiCart, apiCartItems, apiCartError, apiAddToCart, apiUpdateCartItem, apiRemoveCartItem, apiClearCart, checkoutCart, refreshCart, apiWorker, workerServicesView, workerLocationsView, workerBookingsView, serviceNameById, apiCustomer, apiBookingsView, apiNotificationsView, chatState]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
