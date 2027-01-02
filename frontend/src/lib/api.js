// Centralized API client for the GalliWork FastAPI backend.
// Base URL comes from VITE_API_URL (see .env.example); defaults to local dev.

const BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "gw-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(status, detail) {
    super(typeof detail === "string" ? detail : "Request failed");
    this.status = status;
    this.detail = detail;
  }
}

async function request(method, path, body, { auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const t = getToken();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the GalliWork server. Is the backend running?");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    const msg = Array.isArray(detail)
      ? detail.map((d) => `${d.loc?.slice(1).join(".") || "field"}: ${d.msg}`).join("; ")
      : detail || `HTTP ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return data;
}

export const api = {
  get: (p, opts) => request("GET", p, undefined, opts),
  post: (p, b, opts) => request("POST", p, b, opts),
  patch: (p, b, opts) => request("PATCH", p, b, opts),
  delete: (p, opts) => request("DELETE", p, undefined, opts),
};

// Convenience groups matching backend routers.
export const authApi = {
  register: (b) => api.post("/auth/register", b, { auth: false }),
  login: (b) => api.post("/auth/login", b, { auth: false }),
  me: () => api.get("/auth/me"),
};

export const catalogApi = {
  categories: () => api.get("/categories", { auth: false }),
  category: (id) => api.get(`/categories/${id}`, { auth: false }),
  categoryServices: (id) => api.get(`/categories/${id}/services`, { auth: false }),
  services: (qs = "") => api.get(`/services${qs}`, { auth: false }),
  createCategory: (b) => api.post("/categories", b),
  updateCategory: (id, b) => api.patch(`/categories/${id}`, b),
  deactivateCategory: (id) => api.delete(`/categories/${id}`),
  createService: (b) => api.post("/services", b),
  updateService: (id, b) => api.patch(`/services/${id}`, b),
  deactivateService: (id) => api.delete(`/services/${id}`),
};

export const workersApi = {
  discover: (qs = "") => api.get(`/workers${qs}`, { auth: false }),
  get: (id) => api.get(`/workers/${id}`, { auth: false }),
  services: (id) => api.get(`/workers/${id}/services`, { auth: false }),
  locations: (id) => api.get(`/workers/${id}/locations`, { auth: false }),
  myProfile: () => api.get("/workers/profile/me"),
  createProfile: (b) => api.post("/workers/profile", b),
  updateProfile: (b) => api.patch("/workers/profile/me", b),
  myServices: () => api.get("/workers/profile/me/services"),
  addService: (b) => api.post("/workers/profile/me/services", b),
  updateService: (id, b) => api.patch(`/workers/profile/me/services/${id}`, b),
  removeService: (id) => api.delete(`/workers/profile/me/services/${id}`),
  myLocations: () => api.get("/workers/profile/me/locations"),
  addLocation: (b) => api.post("/workers/profile/me/locations", b),
  updateLocation: (id, b) => api.patch(`/workers/profile/me/locations/${id}`, b),
  deleteLocation: (id) => api.delete(`/workers/profile/me/locations/${id}`),
};

export const addressesApi = {
  list: () => api.get("/addresses"),
  create: (b) => api.post("/addresses", b),
  get: (id) => api.get(`/addresses/${id}`),
  update: (id, b) => api.patch(`/addresses/${id}`, b),
  remove: (id) => api.delete(`/addresses/${id}`),
  setDefault: (id) => api.patch(`/addresses/${id}/default`),
};

export const cartApi = {
  get: () => api.get("/cart"),
  add: (b) => api.post("/cart/items", b),
  update: (id, b) => api.patch(`/cart/items/${id}`, b),
  remove: (id) => api.delete(`/cart/items/${id}`),
  clear: () => api.delete("/cart"),
};

export const bookingsApi = {
  checkout: (b) => api.post("/bookings/checkout", b),
  list: () => api.get("/bookings"),
  get: (id) => api.get(`/bookings/${id}`),
  cancel: (id) => api.patch(`/bookings/${id}/cancel`),
  accept: (id) => api.patch(`/bookings/${id}/accept`),
  reject: (id) => api.patch(`/bookings/${id}/reject`),
  complete: (id) => api.patch(`/bookings/${id}/complete`),
  payment: (id) => api.patch(`/bookings/${id}/payment`),
};

export const notificationsApi = {
  list: (qs = "") => api.get(`/notifications${qs}`),
  unreadCount: () => api.get("/notifications/unread-count"),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
  remove: (id) => api.delete(`/notifications/${id}`),
  clear: () => api.delete("/notifications"),
};

export const adminApi = {
  stats: () => api.get("/admin/stats"),
  workers: (params = {}) => api.get("/admin/workers", { params }),
  worker: (id) => api.get(`/admin/workers/${id}`),
  approveWorker: (id) => api.post(`/admin/workers/${id}/approve`),
  rejectWorker: (id, reason) => api.post(`/admin/workers/${id}/reject`, { reason }),
  users: (params = {}) => api.get("/admin/users", { params }),
  setUserActive: (id, active) => api.patch(`/admin/users/${id}/active`, null, { params: { active } }),
  bookings: (params = {}) => api.get("/admin/bookings", { params }),
};

export const reviewsApi = {
  create: (b) => api.post("/reviews", b),
  forWorker: (workerId, qs = "") => api.get(`/reviews/worker/${workerId}${qs}`, { auth: false }),
  mine: () => api.get("/reviews/mine"),
};

export const chatApi = {
  conversations: () => api.get("/conversations"),
  unreadCount: () => api.get("/conversations/unread-count"),
  messages: (id, qs = "") => api.get(`/conversations/${id}/messages${qs}`),
  send: (id, content) => api.post(`/conversations/${id}/messages`, { content }),
  markRead: (id) => api.patch(`/conversations/${id}/read`),
};
