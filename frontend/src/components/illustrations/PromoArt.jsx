import React from "react";
import { Person, INK, SKIN, HAIR, SHIRTS } from "./Person";

// Small illustrated promo banners, viewBox 0 0 96 96.
// Used inside compact strips — never oversized.

const S = { stroke: INK, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" };
const SAND = "#d8cbb7";
const SAGE = "#718477";
const MINT = "#e7ebe1";
const PEACH = "#f3e4da";
const BUTTER = "#f7f0dc";
const WHITE = "#ffffff";
const CREAM = "#f7f1e7";

const ART = {
  // Trusted neighbourhood workers — trio of friendly pros
  workers: (
    <g>
      <ellipse cx="48" cy="86" rx="34" ry="6" fill={INK} opacity="0.08" />
      <g transform="translate(30,58) scale(0.62)">
        <Person skin={SKIN[0]} hair={HAIR[0]} shirt={SAGE} />
      </g>
      <g transform="translate(50,52) scale(0.72)">
        <Person skin={SKIN[1]} hair={HAIR[1]} hairStyle="bun" shirt={PEACH} />
      </g>
      <g transform="translate(68,58) scale(0.6)">
        <Person skin={SKIN[2]} hair={HAIR[2]} shirt={BUTTER} />
      </g>
      {/* badge */}
      <circle cx="66" cy="30" r="10" fill={WHITE} {...S} strokeWidth="2.2" />
      <path d="M66 25 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.6 Z" fill={SAND} {...S} strokeWidth="1.4" />
    </g>
  ),

  // Emergency repairs — worker + lightning + siren
  emergency: (
    <g>
      <ellipse cx="48" cy="86" rx="32" ry="6" fill={INK} opacity="0.08" />
      <g transform="translate(38,58) scale(0.66)">
        <Person skin={SKIN[3]} hair={HAIR[0]} shirt={MINT} />
      </g>
      {/* lightning bolt */}
      <path d="M66 18 l-9 15 h7 l-4 13 13 -17 h-8 l5 -11 Z" fill={BUTTER} {...S} strokeWidth="2.2" />
      {/* siren */}
      <g transform="translate(24,26)">
        <path d="M-8 0 a8 8 0 0 1 16 0 Z" fill={PEACH} {...S} strokeWidth="2" />
        <rect x="-10" y="0" width="20" height="4" rx="2" fill={SAGE} {...S} strokeWidth="1.8" />
        <path d="M-4 -6 a4 4 0 0 1 8 0" fill="none" stroke={INK} strokeWidth="1.8" />
      </g>
      <circle cx="70" cy="70" r="4" fill={PEACH} {...S} strokeWidth="1.6" />
    </g>
  ),

  // Home cleaning — spray + bubbles + sparkle
  cleaning: (
    <g>
      <ellipse cx="48" cy="80" rx="30" ry="6" fill={INK} opacity="0.08" />
      {/* spray bottle */}
      <g transform="translate(44,52)">
        <rect x="-13" y="-6" width="26" height="34" rx="7" fill={WHITE} {...S} strokeWidth="2.6" />
        <rect x="-13" y="-6" width="26" height="12" rx="6" fill={MINT} {...S} strokeWidth="2" />
        <rect x="-4" y="-18" width="8" height="12" rx="2.5" fill={SAGE} {...S} strokeWidth="2" />
        <path d="M4 -18 h10 l-3 5 h-7 Z" fill={INK} />
        <path d="M10 -13 h6" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
      {/* bubbles */}
      <circle cx="24" cy="60" r="7" fill={WHITE} {...S} strokeWidth="2" />
      <circle cx="14" cy="74" r="5" fill={WHITE} {...S} strokeWidth="1.8" />
      <circle cx="32" cy="76" r="4" fill={WHITE} {...S} strokeWidth="1.8" />
      {/* sparkle */}
      <path d="M74 34 l2.6 7 7 2.6 -7 2.6 -2.6 7 -2.6 -7 -7 -2.6 7 -2.6 Z" fill={SAND} {...S} strokeWidth="1.8" />
      <path d="M20 30 l1.8 4.8 4.8 1.8 -4.8 1.8 -1.8 4.8 -1.8 -4.8 -4.8 -1.8 4.8 -1.8 Z" fill={PEACH} {...S} strokeWidth="1.6" />
    </g>
  ),

  // Daily household services — basket + folded clothes + sparkle
  chores: (
    <g>
      <ellipse cx="48" cy="84" rx="32" ry="6" fill={INK} opacity="0.08" />
      {/* basket */}
      <g transform="translate(46,62)">
        <path d="M-20 0 L20 0 L16 26 L-16 26 Z" fill={SAND} {...S} strokeWidth="2.6" />
        <path d="M-20 6 L20 6 M-18.4 13 L18.4 13 M-16.8 20 L16.8 20" stroke={INK} strokeWidth="1.4" opacity="0.45" />
      </g>
      {/* folded clothes */}
      <rect x="32" y="46" width="30" height="10" rx="5" fill={WHITE} {...S} strokeWidth="2.2" />
      <rect x="36" y="36" width="22" height="9" rx="4.5" fill={PEACH} {...S} strokeWidth="2.2" />
      <path d="M30 60 q6 -10 14 -6 q8 4 14 -2" fill="none" stroke={SAGE} strokeWidth="2.6" strokeLinecap="round" />
      {/* sparkle */}
      <path d="M76 24 l2.2 5.8 5.8 2.2 -5.8 2.2 -2.2 5.8 -2.2 -5.8 -5.8 -2.2 5.8 -2.2 Z" fill={BUTTER} {...S} strokeWidth="1.8" />
    </g>
  ),
};

export default function PromoArt({ kind, className }) {
  return (
    <svg viewBox="0 0 96 96" className={className || "h-20 w-20"} aria-hidden>
      {ART[kind] || ART.workers}
    </svg>
  );
}
