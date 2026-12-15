import React from "react";

// Shared cute-character primitives. All scenes use viewBox 0 0 64 64,
// navy outlines, warm cream/sand/sage fills.

export const INK = "#17243b";
export const SKIN = ["#f4cfa8", "#e8b184", "#d19a66", "#b57f4e", "#96603a"];
export const HAIR = ["#2e2a26", "#4a3626", "#6e5638", "#8a8f94"];
export const SHIRTS = ["#718477", "#d8cbb7", "#f3e4da", "#e7ebe1", "#eae4d8", "#424b5a"];

const S = { stroke: INK, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" };

/**
 * A small friendly person. Local coords: feet at y=0, centred on x=0.
 * Place with transform={`translate(x,y) scale(s)`}.
 */
export function Person({ skin = SKIN[1], hair = HAIR[0], hairStyle = "short", shirt = SHIRTS[0], scale = 1, flip = false }) {
  return (
    <g transform={`scale(${flip ? -scale : scale},${scale})`}>
      {/* ground shadow */}
      <ellipse cx="0" cy="1" rx="11" ry="2.6" fill={INK} opacity="0.08" />
      {/* legs + shoes */}
      <rect x="-7.5" y="-13" width="5.5" height="13" rx="2.6" fill="#424b5a" {...S} />
      <rect x="2" y="-13" width="5.5" height="13" rx="2.6" fill="#424b5a" {...S} />
      <ellipse cx="-4.7" cy="-0.8" rx="4" ry="1.8" fill={INK} />
      <ellipse cx="4.7" cy="-0.8" rx="4" ry="1.8" fill={INK} />
      {/* body */}
      <rect x="-11.5" y="-31" width="23" height="19" rx="9" fill={shirt} {...S} />
      {/* arms */}
      <circle cx="-13" cy="-25" r="3.1" fill={skin} {...S} />
      <circle cx="13" cy="-25" r="3.1" fill={skin} {...S} />
      {/* head */}
      <circle cx="0" cy="-38" r="9.6" fill={skin} {...S} />
      {/* hair */}
      {hairStyle === "bun" && <circle cx="0" cy="-48.5" r="4" fill={hair} {...S} />}
      {hairStyle === "cap" ? (
        <>
          <path d="M-9.8 -40 a9.8 9.8 0 0 1 19.6 0 l0 -1.5 a8.3 8.3 0 0 0 -19.6 0 Z" fill={hair} {...S} />
          <rect x="-10.5" y="-42.5" width="21" height="3.6" rx="1.8" fill={hair} {...S} />
        </>
      ) : (
        <circle cx="0" cy="-40.5" r="10.4" fill={hair} {...S} />
      )}
      <circle cx="0" cy="-37.5" r="9" fill={skin} />
      {hairStyle === "long" && (
        <>
          <rect x="-11" y="-36" width="3.4" height="12" rx="1.7" fill={hair} {...S} />
          <rect x="7.6" y="-36" width="3.4" height="12" rx="1.7" fill={hair} {...S} />
        </>
      )}
      {/* face */}
      <circle cx="-3.4" cy="-38.6" r="1.3" fill={INK} />
      <circle cx="3.4" cy="-38.6" r="1.3" fill={INK} />
      <path d="M-3 -35 q3 2.6 6 0" fill="none" {...S} strokeWidth="1.4" />
      <circle cx="-6" cy="-35.6" r="1.5" fill="#e8b4a0" opacity="0.65" />
      <circle cx="6" cy="-35.6" r="1.5" fill="#e8b4a0" opacity="0.65" />
    </g>
  );
}

/** Props/tools a scene can place: returns consistent stroke styling. */
export function Tool({ children, ...rest }) {
  return <g {...S} {...rest}>{children}</g>;
}
