// Maps backend worker payloads to the frontend worker shape used by
// WorkerCard / WorkerProfile / Discover, plus service-mode translation.
import { workersApi } from "./api";

// serviceMode: frontend visit|shop|both <-> backend visits_customer|customers_visit_shop|both
const TO_BACKEND = { visit: "visits_customer", shop: "customers_visit_shop", both: "both" };
const TO_FRONTEND = { visits_customer: "visit", customers_visit_shop: "shop", both: "both" };
export const serviceModeToBackend = (m) => TO_BACKEND[m] || m;
export const serviceModeToFrontend = (m) => TO_FRONTEND[m] || m;
export const SERVICE_MODE_LABEL = { visit: "I visit customers", shop: "Customers visit my shop", both: "Both" };

// category_name (backend) -> category slug (frontend id), via catalog list.
export function categorySlugByName(categories) {
  const map = {};
  for (const c of categories || []) map[c.name.toLowerCase()] = c.id;
  return map;
}

// profile: PublicWorkerResponse | WorkerProfileResponse
// services: PublicWorkerServiceResponse[] (optional)
// locations: WorkerLocationPublicResponse[] (optional)
export function mapWorker(profile, services = [], locations = [], slugByName = {}) {
  const cats = [...new Set(services.map((s) => slugByName[(s.category_name || "").toLowerCase()]).filter(Boolean))];
  const avail = services.filter((s) => s.is_available !== false);
  const minSvc = avail.length ? avail.reduce((a, b) => (Number(a.price) <= Number(b.price) ? a : b)) : null;
  const primary = (locations.find((l) => l.is_primary) || locations[0]) || null;
  const radiusKm = locations.length ? Math.max(...locations.map((l) => Number(l.service_radius_km) || 0)) : 5;
  const modes = [...new Set(locations.map((l) => serviceModeToFrontend(l.service_mode)).filter(Boolean))];
  return {
    id: profile.id,
    name: profile.display_name || profile.business_name || "Worker",
    businessName: profile.business_name || null,
    phone: "",
    categories: cats.length ? cats : [],
    services: avail.map((s) => s.service_name),
    serviceDetails: avail,
    rate: minSvc ? Number(minSvc.price) : 0,
    rateUnit: minSvc?.pricing_type || "per task",
    rating: Number(profile.average_rating ?? profile.rating ?? 0),
    reviewCount: profile.total_reviews ?? profile.reviewCount ?? 0,
    availability: "online", // backend has no presence API yet — see report
    verified: true,         // discovery endpoints only return verified workers
    identityVerified: true,
    verificationStatus: profile.verification_status || "verified",
    location: primary?.locality || "",
    lat: primary?.latitude ?? null,
    lng: primary?.longitude ?? null,
    distanceKm: null,
    hours: { start: "09:00", end: "18:00" },
    radiusKm,
    serviceMode: modes.length === 2 ? "both" : modes[0] || "both",
    locations,
    pin: { available: false, landmark: "" },
    shop: profile.business_name ? { name: profile.business_name, landmark: primary?.locality || "" } : null,
    tags: [],
    about: profile.bio || "",
    experience: profile.experience || "",
    profileImage: profile.profile_image || null,
    joined: "",
    _raw: profile,
  };
}

// Find the WorkerService UUID for a service name on a mapped worker —
// required by POST /cart/items (worker_service_id).
export function workerServiceIdFor(worker, serviceName) {
  const s = (worker?.serviceDetails || []).find((x) => x.service_name === serviceName);
  return s?.id || null;
}

export async function fetchPublicWorker(id, slugByName = {}) {
  const [profile, services, locations] = await Promise.all([
    workersApi.get(id),
    workersApi.services(id).catch(() => []),
    workersApi.locations(id).catch(() => []),
  ]);
  return mapWorker(profile, services, locations, slugByName);
}
