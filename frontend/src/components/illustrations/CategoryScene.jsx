import React from "react";
import { Person, Tool, INK, SKIN, HAIR, SHIRTS } from "./Person";

// 14 cohesive category scenes.
// viewBox is padded beyond the nominal 64x64 art area because scene artwork
// (heads, tools) is authored up to y=-17 / x=67 — the old "0 0 64 64" box was
// cropping it. Content union measured live: x 0..67, y -17..64.
// Navy outlines, warm fills, consistent proportions.

const CREAM = "#f7f1e7";
const SAND = "#d8cbb7";
const SAGE = "#718477";
const MINT = "#e7ebe1";
const PEACH = "#f3e4da";
const BUTTER = "#f7f0dc";
const WHITE = "#ffffff";
const INKLT = "#424b5a";

function Scene({ children }) {
  return (
    <svg viewBox="-4 -22 76 90" className="h-full w-full" aria-hidden>
      {children}
    </svg>
  );
}

const SCENES = {
  // 1. Ironing — iron + folded clothes
  ironing: (
    <Scene>
      <g transform="translate(32,34)">
        {/* folded clothes stack */}
        <rect x="-16" y="-4" width="32" height="7" rx="3.5" fill={MINT} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <rect x="-15" y="-11" width="30" height="7" rx="3.5" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <rect x="-14" y="-18" width="28" height="7" rx="3.5" fill={PEACH} {...{ stroke: INK, strokeWidth: 1.6 }} />
        {/* iron */}
        <g transform="translate(2,-22)">
          <path d="M-11 4 L11 4 L7 -4 L-7 -4 Z" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" }} />
          <rect x="-3" y="-11" width="6" height="8" rx="3" fill={INK} />
          <path d="M-7 -4 q7 -4 14 0" fill="none" stroke={INK} strokeWidth="1.4" />
          {/* steam */}
          <path d="M-2 -14 q-3 -4 0 -7 M4 -14 q3 -4 0 -7" fill="none" stroke={SAGE} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </g>
    </Scene>
  ),

  // 2. Tailoring — sewing machine + tailor
  tailors: (
    <Scene>
      <g transform="translate(20,36) scale(0.9)">
        <Person skin={SKIN[2]} hair={HAIR[1]} hairStyle="bun" shirt={PEACH} />
      </g>
      <g transform="translate(46,30)">
        {/* sewing machine */}
        <rect x="-13" y="-8" width="24" height="16" rx="4" fill={BUTTER} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <rect x="-13" y="-13" width="10" height="6" rx="2" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.4 }} />
        <circle cx="8" cy="-1" r="3" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.4 }} />
        <path d="M-13 2 L13 2" stroke={INK} strokeWidth="1.4" />
        {/* thread spool */}
        <rect x="-4" y="-20" width="6" height="7" rx="1.5" fill={PEACH} {...{ stroke: INK, strokeWidth: 1.3 }} />
        <path d="M-4 -16 q3 4 0 8 M-1 -16 q3 4 0 8 M2 -16 q3 4 0 8" fill="none" stroke={INK} strokeWidth="0.9" />
      </g>
    </Scene>
  ),

  // 3. Plumbing — friendly plumber with wrench + pipe
  plumbers: (
    <Scene>
      <g transform="translate(30,36)">
        <Person skin={SKIN[0]} hair={HAIR[0]} shirt={SAGE} />
        {/* pipe */}
        <rect x="-26" y="-14" width="14" height="7" rx="3.5" fill={SAND} {...{ stroke: INK, strokeWidth: 1.5 }} transform="rotate(-18)" />
        <rect x="12" y="-16" width="14" height="7" rx="3.5" fill={SAND} {...{ stroke: INK, strokeWidth: 1.5 }} transform="rotate(15)" />
        {/* wrench */}
        <g transform="translate(11,-24) rotate(30)">
          <rect x="-1.6" y="-9" width="3.2" height="16" rx="1.6" fill={INKLT} />
          <path d="M-5 -9 a5 5 0 1 1 10 0 l-2.4 1.6 a2.6 2.6 0 0 0 -5.2 0 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1.4 }} />
        </g>
        {/* droplet */}
        <path d="M-20 6 q4 6 0 9 q-4 -3 0 -9" fill="#9db8c9" {...{ stroke: INK, strokeWidth: 1.2 }} />
      </g>
    </Scene>
  ),

  // 4. Electrical — electrician with lightbulb + bolt
  electricians: (
    <Scene>
      <g transform="translate(24,36)">
        <Person skin={SKIN[3]} hair={HAIR[2]} hairStyle="short" shirt={BUTTER} />
      </g>
      <g transform="translate(48,26)">
        {/* glowing bulb */}
        <circle cx="0" cy="-2" r="10" fill={BUTTER} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <path d="M-3 5 h6 l-1 4 h-4 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1.4 }} />
        <path d="M-1 -5 q1 -3 0 -5 M4 -4 q1 -3 0 -5" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        {/* bolt */}
        <path d="M2 -14 l-4 7 h4 l-2 6 6 -8 h-4 l2 -5 Z" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.3, strokeLinejoin: "round" }} />
      </g>
      {/* wire */}
      <path d="M10 40 q10 -8 22 -4" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="3 3" />
    </Scene>
  ),

  // 5. Maid services — cleaner with spray bottle + sparkles
  maids: (
    <Scene>
      <g transform="translate(22,36)">
        <Person skin={SKIN[1]} hair={HAIR[1]} hairStyle="long" shirt={MINT} />
      </g>
      <g transform="translate(47,34)">
        {/* spray bottle */}
        <rect x="-6" y="-10" width="13" height="18" rx="4" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.5 }} />
        <rect x="-2" y="-15" width="5" height="6" rx="1.5" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.3 }} />
        <path d="M3 -15 h6 l-1.5 3 h-5 Z" fill={INKLT} />
        <rect x="-4" y="-6" width="9" height="8" rx="1.5" fill={MINT} {...{ stroke: INK, strokeWidth: 1 }} />
        {/* sparkles */}
        <path d="M14 -12 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1 }} />
        <path d="M-14 -16 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" fill={PEACH} {...{ stroke: INK, strokeWidth: 0.9 }} />
      </g>
    </Scene>
  ),

  // 6. Carpentry — carpenter with plank + hammer
  carpenters: (
    <Scene>
      <g transform="translate(26,36)">
        <Person skin={SKIN[2]} hair={HAIR[0]} shirt={PEACH} />
      </g>
      <g transform="translate(47,36)">
        {/* wooden plank */}
        <rect x="-14" y="-3" width="26" height="8" rx="2" fill="#c9a06c" {...{ stroke: INK, strokeWidth: 1.5 }} transform="rotate(-8)" />
        <circle cx="-8" cy="1" r="1" fill={INK} />
        <circle cx="4" cy="0.4" r="1" fill={INK} />
        {/* hammer */}
        <g transform="translate(4,-14) rotate(35)">
          <rect x="-1.6" y="-2" width="3.2" height="14" rx="1.6" fill="#8a6a45" {...{ stroke: INK, strokeWidth: 1.2 }} />
          <rect x="-6" y="-8" width="12" height="7" rx="2.5" fill={SAND} {...{ stroke: INK, strokeWidth: 1.4 }} />
        </g>
        {/* sawdust dots */}
        <circle cx="-10" cy="10" r="1.2" fill={SAND} />
        <circle cx="-4" cy="12" r="1" fill={SAND} />
        <circle cx="2" cy="11" r="1.2" fill={SAND} />
      </g>
    </Scene>
  ),

  // 7. AC repair — technician + AC unit + snowflake
  act: (
    <Scene>
      <g transform="translate(24,34)">
        <Person skin={SKIN[0]} hair={HAIR[3]} shirt={MINT} />
      </g>
      <g transform="translate(48,30)">
        {/* AC unit */}
        <rect x="-14" y="-10" width="26" height="18" rx="4" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <rect x="-14" y="-10" width="26" height="5" rx="2.5" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.3 }} />
        <path d="M-8 2 h10 M-8 6 h10 M-8 -3 h16" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
        {/* snowflake */}
        <g transform="translate(-2,-18)" stroke={SAGE} strokeWidth="1.5" strokeLinecap="round">
          <path d="M0 -4 V4 M-3.5 -2 L3.5 2 M-3.5 2 L3.5 -2" />
        </g>
      </g>
    </Scene>
  ),

  // 8. RO repair — technician + water purifier + droplet
  ro: (
    <Scene>
      <g transform="translate(24,36)">
        <Person skin={SKIN[1]} hair={HAIR[1]} hairStyle="bun" shirt={BUTTER} />
      </g>
      <g transform="translate(47,32)">
        {/* purifier body */}
        <rect x="-9" y="-14" width="18" height="26" rx="5" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <rect x="-9" y="-14" width="18" height="8" rx="4" fill={MINT} {...{ stroke: INK, strokeWidth: 1.3 }} />
        {/* tap + glass */}
        <path d="M9 -4 h5 v3 q0 3 -3 3 h-2" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        <rect x="12" y="4" width="7" height="9" rx="1.5" fill="#cfe4ee" {...{ stroke: INK, strokeWidth: 1.3 }} />
        {/* droplet */}
        <path d="M0 6 q3.5 5 0 8 q-3.5 -3 0 -8" fill="#9db8c9" {...{ stroke: INK, strokeWidth: 1.1 }} />
      </g>
    </Scene>
  ),

  // 9. Appliance repair — technician + washing machine + fridge
  appliance: (
    <Scene>
      <g transform="translate(24,36)">
        <Person skin={SKIN[3]} hair={HAIR[0]} shirt={PEACH} />
      </g>
      <g transform="translate(47,34)">
        {/* washing machine */}
        <rect x="-15" y="-12" width="24" height="22" rx="4" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <circle cx="-3" cy="-1" r="7" fill={MINT} {...{ stroke: INK, strokeWidth: 1.5 }} />
        <circle cx="-3" cy="-1" r="3" fill={WHITE} {...{ stroke: INK, strokeWidth: 1 }} />
        <rect x="7" y="-9" width="5" height="4" rx="1" fill={SAGE} {...{ stroke: INK, strokeWidth: 1 }} />
        {/* screwdriver */}
        <g transform="translate(8,-16) rotate(-30)">
          <rect x="-1.4" y="-2" width="2.8" height="10" rx="1.4" fill={INKLT} />
          <path d="M-3 -2 h6 l-1.5 -3 h-3 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1 }} />
        </g>
      </g>
    </Scene>
  ),

  // 10. Cobblers — shoemaker + shoe + awl
  cobblers: (
    <Scene>
      <g transform="translate(26,36)">
        <Person skin={SKIN[2]} hair={HAIR[1]} hairStyle="long" shirt={SAGE} />
      </g>
      <g transform="translate(47,36)">
        {/* shoe */}
        <path d="M-14 6 q0 -8 8 -8 q8 0 10 5 q2 4 -2 6 l-12 1 q-4 0 -4 -4 Z" fill={PEACH} {...{ stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" }} />
        <path d="M-14 6 q6 1 10 0 M-6 -2 q4 1 8 0" fill="none" stroke={INK} strokeWidth="1.1" />
        <rect x="-14" y="4" width="22" height="3.4" rx="1.7" fill={INKLT} />
        {/* awl */}
        <g transform="translate(6,-12) rotate(25)">
          <rect x="-1.3" y="0" width="2.6" height="12" rx="1.3" fill="#8a6a45" {...{ stroke: INK, strokeWidth: 1 }} />
          <path d="M-1.3 0 L0 -5 L1.3 0 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1 }} />
        </g>
      </g>
    </Scene>
  ),

  // 11. Laundry — basket + folded clothes + hanger
  laundry: (
    <Scene>
      <g transform="translate(32,38)">
        {/* basket */}
        <path d="M-15 0 L15 0 L12 16 L-12 16 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 1.7, strokeLinejoin: "round" }} />
        <path d="M-15 4 L15 4 M-13.8 8 L13.8 8 M-12.6 12 L12.6 12" stroke={INK} strokeWidth="1" opacity="0.5" />
        {/* clothes pile */}
        <rect x="-12" y="-8" width="24" height="8" rx="4" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.5 }} />
        <rect x="-9" y="-14" width="18" height="7" rx="3.5" fill={MINT} {...{ stroke: INK, strokeWidth: 1.5 }} />
        <path d="M10 -16 q4 -6 8 -2 q3 4 -1 5" fill="none" stroke={SAGE} strokeWidth="1.8" strokeLinecap="round" />
        {/* bubbles */}
        <circle cx="-18" cy="-10" r="2.4" fill={WHITE} {...{ stroke: INK, strokeWidth: 1 }} />
        <circle cx="-13" cy="-16" r="1.6" fill={WHITE} {...{ stroke: INK, strokeWidth: 0.9 }} />
        <circle cx="18" cy="-8" r="2" fill={WHITE} {...{ stroke: INK, strokeWidth: 1 }} />
      </g>
    </Scene>
  ),

  // 12. Home cooks — cook + pot + steam
  cooks: (
    <Scene>
      <g transform="translate(22,36)">
        <Person skin={SKIN[0]} hair={HAIR[0]} hairStyle="bun" shirt={WHITE} />
      </g>
      <g transform="translate(47,34)">
        {/* pot */}
        <rect x="-13" y="-6" width="24" height="16" rx="5" fill={INKLT} {...{ stroke: INK, strokeWidth: 1.6 }} />
        <ellipse cx="-6" cy="-6" rx="4" ry="2" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.3 }} />
        <ellipse cx="5" cy="-6" rx="4" ry="2" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.3 }} />
        {/* steam */}
        <path d="M-4 -12 q-3 -4 0 -7 M4 -12 q3 -4 0 -7" fill="none" stroke={SAGE} strokeWidth="1.7" strokeLinecap="round" />
        {/* spoon */}
        <g transform="translate(12,-14) rotate(20)">
          <rect x="-1.3" y="0" width="2.6" height="11" rx="1.3" fill="#8a6a45" {...{ stroke: INK, strokeWidth: 1 }} />
          <ellipse cx="0" cy="-3" rx="3.4" ry="4" fill={SAND} {...{ stroke: INK, strokeWidth: 1.2 }} />
        </g>
      </g>
    </Scene>
  ),

  // 13. Painting — painter + roller + bucket
  painters: (
    <Scene>
      <g transform="translate(24,36)">
        <Person skin={SKIN[1]} hair={HAIR[2]} hairStyle="cap" shirt={PEACH} />
      </g>
      <g transform="translate(47,34)">
        {/* paint bucket */}
        <path d="M-12 -2 L12 -2 L9 14 L-9 14 Z" fill={WHITE} {...{ stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" }} />
        <ellipse cx="0" cy="-2" rx="12" ry="3.4" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.5 }} />
        {/* roller on wall stroke */}
        <path d="M-20 -18 h26" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.25" />
        <g transform="translate(8,-14) rotate(28)">
          <rect x="-1.5" y="-8" width="3" height="14" rx="1.5" fill="#8a6a45" {...{ stroke: INK, strokeWidth: 1 }} />
          <rect x="-5" y="-13" width="10" height="6" rx="2" fill={SAGE} {...{ stroke: INK, strokeWidth: 1.2 }} />
        </g>
      </g>
    </Scene>
  ),

  // 14. Mobile repair — technician + smartphone + screwdriver
  mobile: (
    <Scene>
      <g transform="translate(24,36)">
        <Person skin={SKIN[3]} hair={HAIR[0]} shirt={MINT} />
      </g>
      <g transform="translate(48,32)">
        {/* smartphone */}
        <rect x="-8" y="-15" width="17" height="28" rx="4" fill={INK} {...{ stroke: INK, strokeWidth: 1.5 }} />
        <rect x="-6" y="-12" width="13" height="20" rx="2" fill={MINT} {...{ stroke: INK, strokeWidth: 1 }} />
        <circle cx="0.5" cy="9" r="1.4" fill={INK} />
        {/* screen sparkle */}
        <path d="M-2 -6 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z" fill={WHITE} />
        {/* screwdriver */}
        <g transform="translate(11,-20) rotate(35)">
          <rect x="-1.3" y="0" width="2.6" height="9" rx="1.3" fill={INKLT} />
          <path d="M-2.6 0 h5.2 l-1.2 -3.4 h-2.8 Z" fill={SAND} {...{ stroke: INK, strokeWidth: 0.9 }} />
        </g>
      </g>
    </Scene>
  ),
};

export default function CategoryScene({ id, className }) {
  const scene = SCENES[id] || SCENES.ironing;
  return <div className={className}>{scene}</div>;
}
