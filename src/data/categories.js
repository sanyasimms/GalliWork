// Data-driven worker category catalogue (PRD section 4: exactly 14 categories).
export const CATEGORIES = [
  { id: "ironing", name: "Ironing workers", icon: "shirt", services: ["Regular ironing", "Steam ironing", "Pickup & delivery ironing"], rateUnit: "per task" },
  { id: "tailors", name: "Tailors", icon: "scissors", services: ["Stitching", "Alterations", "Garment repairs"], rateUnit: "per task" },
  { id: "plumbers", name: "Plumbers", icon: "wrench", services: ["Tap repairs", "Pipe leaks", "Bathroom plumbing"], rateUnit: "per visit" },
  { id: "electricians", name: "Electricians", icon: "zap", services: ["Wiring", "Switches & fans", "Electrical repairs"], rateUnit: "per visit" },
  { id: "maids", name: "Maids", icon: "sparkles", services: ["Daily cleaning", "Household assistance"], rateUnit: "per task" },
  { id: "carpenters", name: "Carpenters", icon: "hammer", services: ["Furniture repair", "Fittings", "Woodwork"], rateUnit: "per task" },
  { id: "act", name: "AC technicians", icon: "snowflake", services: ["Servicing", "Installation", "Maintenance"], rateUnit: "per visit" },
  { id: "ro", name: "RO technicians", icon: "droplets", services: ["Water purifier servicing", "Filter replacement"], rateUnit: "per visit" },
  { id: "appliance", name: "Appliance repairers", icon: "cog", services: ["Washing machine repair", "Refrigerator repair", "Microwave repair"], rateUnit: "per visit" },
  { id: "cobblers", name: "Cobblers", icon: "footprints", services: ["Shoe repair", "Polishing", "Sole replacement"], rateUnit: "per task" },
  { id: "laundry", name: "Laundry workers", icon: "layers", services: ["Washing", "Folding", "Dry cleaning"], rateUnit: "per task" },
  { id: "cooks", name: "Home cooks", icon: "chef-hat", services: ["Daily meals", "Meal preparation"], rateUnit: "per task" },
  { id: "painters", name: "Painters", icon: "paintbrush", services: ["Wall painting", "Touch-ups"], rateUnit: "per task" },
  { id: "mobile", name: "Mobile repairers", icon: "smartphone", services: ["Screen repair", "Battery replacement", "Charging-port repair"], rateUnit: "per task" },
];

export const MICRO_TASK_CATEGORIES = ["ironing", "tailors", "maids", "carpenters", "cobblers", "laundry", "cooks", "painters", "mobile"];
export const SCHEDULED_CATEGORIES = ["plumbers", "electricians", "act", "ro", "appliance"];

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}
export function getCategories(ids) {
  return ids.map((id) => getCategory(id)).filter(Boolean);
}
