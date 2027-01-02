import React from "react";
import { INK, SHIRTS, SKIN, HAIR } from "./Person";

// Cute empty-state illustrations, viewBox 0 0 96 96.

const S = { stroke: INK, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" };
const SAND = "#d8cbb7";
const SAGE = "#718477";
const MINT = "#e7ebe1";
const PEACH = "#f3e4da";
const BUTTER = "#f7f0dc";
const CREAM = "#f7f1e7";
const WHITE = "#ffffff";

const ART = {
  generic: (
    <g>
      <ellipse cx="48" cy="78" rx="26" ry="6" fill={INK} opacity="0.07" />
      <rect x="26" y="34" width="44" height="36" rx="8" fill={WHITE} {...S} />
      <path d="M26 42 h44" stroke={INK} strokeWidth="2" />
      <circle cx="48" cy="58" r="8" fill={MINT} {...S} strokeWidth="2" />
      <path d="M44 58 l3 3 6 -6" fill="none" stroke={SAGE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  bookings: (
    <g>
      <ellipse cx="48" cy="80" rx="28" ry="6" fill={INK} opacity="0.07" />
      {/* open box */}
      <path d="M22 52 L48 38 L74 52 L70 74 L26 74 Z" fill={BUTTER} {...S} />
      <path d="M22 52 L26 74 M74 52 L70 74 M48 38 V74" stroke={INK} strokeWidth="1.8" />
      {/* paper plane */}
      <g transform="translate(48,22) rotate(-12)">
        <path d="M-16 4 L18 -6 L4 12 L-2 6 Z" fill={WHITE} {...S} strokeWidth="2" />
        <path d="M4 12 L18 -6" stroke={SAGE} strokeWidth="2" fill="none" />
      </g>
      {/* calendar corner */}
      <rect x="62" y="14" width="20" height="18" rx="4" fill={WHITE} {...S} strokeWidth="2" />
      <path d="M62 20 h20 M68 14 v12 M76 14 v12" stroke={SAGE} strokeWidth="1.8" />
    </g>
  ),
  favourites: (
    <g>
      <ellipse cx="48" cy="80" rx="24" ry="6" fill={INK} opacity="0.07" />
      <path d="M48 66 C34 54 26 46 26 36 C26 28 32 24 38 24 C43 24 46 27 48 31 C50 27 53 24 58 24 C64 24 70 28 70 36 C70 46 62 54 48 66 Z" fill={PEACH} {...S} />
      <path d="M48 66 C42 60 38 56 36 52" fill="none" stroke={SAGE} strokeWidth="2.2" strokeLinecap="round" />
      {/* sparkles */}
      <path d="M74 22 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 Z" fill={SAND} {...S} strokeWidth="1.6" />
      <path d="M22 30 l1.8 4.4 4.4 1.8 -4.4 1.8 -1.8 4.4 -1.8 -4.4 -4.4 -1.8 4.4 -1.8 Z" fill={MINT} {...S} strokeWidth="1.6" />
    </g>
  ),
  search: (
    <g>
      <ellipse cx="48" cy="80" rx="30" ry="6" fill={INK} opacity="0.07" />
      {/* magnifier */}
      <circle cx="42" cy="44" r="20" fill={WHITE} {...S} />
      <circle cx="42" cy="44" r="12" fill={MINT} opacity="0.7" />
      <path d="M56 58 L70 72" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M56 58 L70 72" stroke={SAGE} strokeWidth="3.4" strokeLinecap="round" />
      {/* question mark */}
      <path d="M38 40 q0 -6 5 -6 q5 0 5 5 q0 4 -5 5 v3" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <circle cx="43" cy="52" r="2" fill={INK} />
    </g>
  ),
  notifications: (
    <g>
      <ellipse cx="48" cy="78" rx="26" ry="6" fill={INK} opacity="0.07" />
      {/* bell */}
      <path d="M48 22 q-14 0 -14 16 v10 l-5 8 h38 l-5 -8 V38 q0 -16 -14 -16 Z" fill={BUTTER} {...S} />
      <path d="M42 56 q6 5 12 0" fill="none" stroke={INK} strokeWidth="2.2" />
      <circle cx="48" cy="20" r="4" fill={SAGE} {...S} strokeWidth="2" />
      {/* zzz / dots */}
      <circle cx="66" cy="30" r="3" fill={SAND} {...S} strokeWidth="1.6" />
      <circle cx="72" cy="22" r="2" fill={PEACH} {...S} strokeWidth="1.6" />
    </g>
  ),
  requests: (
    <g>
      <ellipse cx="48" cy="80" rx="28" ry="6" fill={INK} opacity="0.07" />
      {/* inbox tray */}
      <path d="M24 44 h48 v26 a6 6 0 0 1 -6 6 H30 a6 6 0 0 1 -6 -6 Z" fill={WHITE} {...S} />
      <path d="M24 44 l6 -12 h36 l6 12" fill={MINT} {...S} />
      {/* down arrow */}
      <path d="M48 56 v-10 M43 50 l5 6 5 -6" fill="none" stroke={SAGE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* paper */}
      <rect x="56" y="20" width="16" height="14" rx="2" fill={PEACH} {...S} strokeWidth="1.8" transform="rotate(8 64 27)" />
    </g>
  ),
};

const KEYWORDS = [
  [/book/i, "bookings"], [/fav/i, "favourites"], [/search|result|found|match/i, "search"],
  [/notif/i, "notifications"], [/request|incoming|job/i, "requests"],
];

export default function EmptyArt({ kind, className }) {
  let k = kind;
  if (!k) {
    // infer from surrounding copy is handled by EmptyState; default generic here
    k = "generic";
  }
  return (
    <svg viewBox="0 0 96 96" className={className || "h-28 w-28"} aria-hidden>
      {ART[k] || ART.generic}
    </svg>
  );
}

export { KEYWORDS };
