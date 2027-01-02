// Localities, hostels, PGs, apartments and societies (PRD section 5.3).
export const LOCALITIES = [
  { id: "indiranagar", name: "Indiranagar", type: "locality", address: "8-2-3 MG Road, Indiranagar" },
  { id: "baner", name: "Baner", type: "locality", address: "Near Baner Market" },
  { id: "koramangala", name: "Koramangala", type: "locality", address: "4th Block, Koramangala" },
  { id: "sector17", name: "Sector 17", type: "locality", address: "Outer Ring Road, Sector 17" },
  { id: "jayanagar", name: "Jayanagar", type: "locality", address: "Near JP Nagar" },
  { id: "whitefield", name: "Whitefield", type: "locality", address: "Near Manyata Tech Park" },
  { id: "hsr", name: "HSR Layout", type: "locality", address: "Near HSR Layout Lake" },
  { id: "vijaynagar", name: "Vijay Nagar", type: "locality", address: "Near Vijay Nagar Main Road" },
  { id: "hostel1", name: "Hostel Residency 1", type: "hostel", address: "Near MG Road, side entrance" },
  { id: "hostel2", name: "Hostel Residency 2", type: "hostel", address: "Near Baner, front desk" },
  { id: "pg1", name: "PG City Residency", type: "pg", address: "Near Sector 17, reception desk" },
  { id: "apartment1", name: "Apartment Skyview", type: "apartment", address: "Near HSR, lift lobby" },
  { id: "society1", name: "Green Valley Society", type: "society", address: "Near Jayanagar, main gate" },
];

export function getLocality(id) {
  return LOCALITIES.find((l) => l.id === id) || null;
}
