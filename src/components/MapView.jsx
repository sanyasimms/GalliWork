import React from "react";

const LAT_MIN = 12.9, LAT_MAX = 13.0;
const LNG_MIN = 77.5, LNG_MAX = 77.65;

function toXY(loc) {
  if (!loc) return { x: 50, y: 50 };
  const x = ((loc.lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 100;
  const y = ((loc.lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 100;
  return { x, y };
}

export default function MapView({ workers }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" preserveAspectRatio="none" aria-label="Map of nearby workers">
      <rect width="100" height="100" fill="#f2ecdf" />
      {/* street grid */}
      <line x1="0" y1="20" x2="100" y2="20" stroke="#faf6ec" strokeWidth="5" />
      <line x1="0" y1="55" x2="100" y2="55" stroke="#faf6ec" strokeWidth="5" />
      <line x1="35" y1="0" x2="35" y2="100" stroke="#faf6ec" strokeWidth="4" />
      <line x1="70" y1="0" x2="70" y2="100" stroke="#faf6ec" strokeWidth="4" />
      <line x1="0" y1="80" x2="100" y2="80" stroke="#faf6ec" strokeWidth="5" />
      <line x1="15" y1="0" x2="15" y2="100" stroke="#faf6ec" strokeWidth="3" />
      {workers.map((w) => {
        const p = toXY(w);
        return (
          <g key={w.id} transform={`translate(${p.x},${p.y})`}>
            <circle r="1.8" fill="#17243b" stroke="#ffffff" strokeWidth="0.5" />
            <circle r="0.6" fill="#ffffff" />
          </g>
        );
      })}
    </svg>
  );
}
