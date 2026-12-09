const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const TOKEN_KEY = "galliwork_token";

export const CATEGORIES = [
  "IRONING",
  "TAILOR",
  "PLUMBER",
  "ELECTRICIAN",
  "MAID",
  "CARPENTER",
];

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError(
      `Could not reach the API at ${API_BASE || "(same origin)"}. Check VITE_API_BASE_URL.`,
      0
    );
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status}).`;
    if (data && data.detail) {
      detail =
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail);
    }
    throw new ApiError(detail, response.status);
  }

  return data;
}

function query(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, value);
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  sendOtp: (phone) =>
    request("/api/auth/send-otp", { method: "POST", body: { phone } }),

  verifyOtp: ({ phone, code, name, role }) =>
    request("/api/auth/verify-otp", {
      method: "POST",
      body: { phone, code, name, role },
    }),

  me: () => request("/api/auth/me", { auth: true }),

  setLocality: (locality) =>
    request("/api/auth/me/locality", {
      method: "PATCH",
      body: { locality },
      auth: true,
    }),

  logout: () => request("/api/auth/logout", { method: "POST", auth: true }),

  nearby: ({ latitude, longitude, radiusKm, category }) =>
    request(
      `/api/workers/nearby${query({
        latitude,
        longitude,
        radius_km: radiusKm,
        category,
      })}`,
      { auth: true }
    ),

  getMyWorkerProfile: () => request("/api/workers/me", { auth: true }),

  saveWorkerProfile: (profile) =>
    request("/api/workers/me", { method: "PUT", body: profile, auth: true }),

  setWorkerStatus: (status) =>
    request("/api/workers/status", {
      method: "PATCH",
      body: status,
      auth: true,
    }),

  getWorkerReviews: (workerId, limit = 20, offset = 0) =>
    request(
      `/api/workers/${workerId}/reviews${query({ limit, offset })}`,
      { auth: true }
    ),

  createOrder: (order) =>
    request("/api/orders", { method: "POST", body: order, auth: true }),

  listOrders: () => request("/api/orders", { auth: true }),

  updateOrderStatus: (orderId, status) =>
    request(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: { status },
      auth: true,
    }),

  createReview: (review) =>
    request("/api/reviews", { method: "POST", body: review, auth: true }),

  createSubscription: (subscription) =>
    request("/api/subscriptions", {
      method: "POST",
      body: subscription,
      auth: true,
    }),

  listSubscriptions: () => request("/api/subscriptions", { auth: true }),

  toggleSubscription: (subscriptionId, action) =>
    request(`/api/subscriptions/${subscriptionId}/toggle`, {
      method: "PATCH",
      body: { action },
      auth: true,
    }),
};

export function describeError(error) {
  if (error instanceof ApiError) {
    return error.message;
  }
  return error?.message || "Something went wrong.";
}
