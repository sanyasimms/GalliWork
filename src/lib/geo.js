// Free geocoding via OpenStreetMap Nominatim (no API key required).
// Swap for Google/Mapbox provider later by changing these functions only.

export async function searchAddresses(query, limit = 6) {
  if (!query || query.trim().length < 3) return [];
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=${limit}&q=${encodeURIComponent(query.trim())}`,
      { headers: { "Accept-Language": "en" } }
    );
    const data = await res.json();
    return (data || []).map((r) => ({
      name: r.display_name?.split(",")[0] || "Location",
      address: (r.display_name || "").split(",").slice(0, 4).join(","),
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      raw: r,
    }));
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      { headers: { "Accept-Language": "en" } }
    );
    const data = await res.json();
    const a = data.address || {};
    return {
      name:
        a.road || a.neighbourhood || a.suburb || a.quarter || a.city_district || a.city ||
        data.display_name?.split(",")[0] || "Custom location",
      address: (data.display_name || "").split(",").slice(0, 4).join(","),
      parts: {
        house: [a.house_number, a.road].filter(Boolean).join(" "),
        building: a.amenity || a.building || a.suburb || "",
        street: a.road || a.pedestrian || a.footway || "",
        locality: a.suburb || a.neighbourhood || a.quarter || a.city_district || a.city || "",
        city: a.city || a.town || a.village || a.county || "",
        state: a.state || "",
        pincode: a.postcode || "",
      },
    };
  } catch {
    return { name: "Custom location", address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, parts: {} };
  }
}

export function getCurrentPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000,
      ...options,
    });
  });
}

// ---------- distance ----------
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function distanceBetween(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  return haversineKm(a.lat, a.lng, b.lat, b.lng);
}

// ---------- address formatting ----------
export function addressLine(addr) {
  if (!addr) return "";
  return [addr.locality, addr.city, addr.state].filter(Boolean).join(", ");
}

export function shortAddress(addr) {
  if (!addr) return "";
  return addr.locality || addr.city || addr.name || "Selected location";
}

export function fullAddress(addr) {
  if (!addr) return "";
  return [
    addr.flat,
    addr.floor,
    addr.building,
    addr.gate,
    addr.street,
    addr.locality,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(", ");
}
