// Data-driven worker category catalogue (PRD section 4: exactly 14 categories).
// This module is also the category store: the admin dashboard can add, edit,
// disable and re-enable categories. Changes persist to localStorage and are
// picked up by every consumer on next render/navigation.

const STORAGE_KEY = "gw-categories";
const EVENT = "gw:categories-changed";

const DEFAULT_CATEGORIES = [
  { id: "ironing", name: "Ironing workers", icon: "shirt", services: ["Regular ironing", "Steam ironing", "Pickup & delivery ironing"], rateUnit: "per task", description: "Pressing and steam ironing with optional pickup.", active: true },
  { id: "tailors", name: "Tailors", icon: "scissors", services: ["Stitching", "Alterations", "Garment repairs"], rateUnit: "per task", description: "Stitching, alterations and garment repairs.", active: true },
  { id: "plumbers", name: "Plumbers", icon: "wrench", services: ["Tap repairs", "Pipe leaks", "Bathroom plumbing"], rateUnit: "per visit", description: "Tap, pipe and bathroom plumbing repairs.", active: true },
  { id: "electricians", name: "Electricians", icon: "zap", services: ["Wiring", "Switches & fans", "Electrical repairs"], rateUnit: "per visit", description: "Wiring, switches, fans and electrical repairs.", active: true },
  { id: "maids", name: "Maids", icon: "sparkles", services: ["Daily cleaning", "Household assistance"], rateUnit: "per task", description: "Daily cleaning and household assistance.", active: true },
  { id: "carpenters", name: "Carpenters", icon: "hammer", services: ["Furniture repair", "Fittings", "Woodwork"], rateUnit: "per task", description: "Furniture repair, fittings and woodwork.", active: true },
  { id: "act", name: "AC technicians", icon: "snowflake", services: ["Servicing", "Installation", "Maintenance"], rateUnit: "per visit", description: "AC servicing, installation and maintenance.", active: true },
  { id: "ro", name: "RO technicians", icon: "droplets", services: ["Water purifier servicing", "Filter replacement"], rateUnit: "per visit", description: "Water purifier servicing and filter replacement.", active: true },
  { id: "appliance", name: "Appliance repairers", icon: "cog", services: ["Washing machine repair", "Refrigerator repair", "Microwave repair"], rateUnit: "per visit", description: "Washing machines, refrigerators and microwaves.", active: true },
  { id: "cobblers", name: "Cobblers", icon: "footprints", services: ["Shoe repair", "Polishing", "Sole replacement"], rateUnit: "per task", description: "Shoe repair, polishing and sole replacement.", active: true },
  { id: "laundry", name: "Laundry workers", icon: "layers", services: ["Washing", "Folding", "Dry cleaning"], rateUnit: "per task", description: "Washing, folding and dry cleaning.", active: true },
  { id: "cooks", name: "Home cooks", icon: "chef-hat", services: ["Daily meals", "Meal preparation"], rateUnit: "per task", description: "Daily meals and meal preparation.", active: true },
  { id: "painters", name: "Painters", icon: "paintbrush", services: ["Wall painting", "Touch-ups"], rateUnit: "per task", description: "Wall painting and touch-ups.", active: true },
  { id: "mobile", name: "Mobile repairers", icon: "smartphone", services: ["Screen repair", "Battery replacement", "Charging-port repair"], rateUnit: "per task", description: "Screen, battery and charging-port repairs.", active: true },
];

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch { /* ignore */ }
  return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
}

// Live binding: importers see the updated array after saveCategories().
export let CATEGORIES = load();

export function saveCategories(list) {
  CATEGORIES = list;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENT));
  }
}

export function subscribeCategories(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export const MICRO_TASK_CATEGORIES = ["ironing", "tailors", "maids", "carpenters", "cobblers", "laundry", "cooks", "painters", "mobile"];
export const SCHEDULED_CATEGORIES = ["plumbers", "electricians", "act", "ro", "appliance"];

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}
export function getCategories(ids) {
  return ids.map((id) => getCategory(id)).filter(Boolean);
}
export function isCategoryActive(id) {
  const c = getCategory(id);
  return c ? c.active !== false : true;
}
