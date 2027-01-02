import React from "react";
import { INK, SKIN, HAIR, SHIRTS } from "./Person";

// Deterministic cute portrait generated from a seed (worker id / name).
// Same seed always renders the same character — cohesive with the scene style.

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

const STYLES = ["short", "bun", "long", "short"];

export default function AvatarArt({ seed = "worker", size = 44, className }) {
  const h = hash(String(seed));
  const skin = SKIN[h % SKIN.length];
  const hair = HAIR[(h >> 3) % HAIR.length];
  const hairStyle = STYLES[(h >> 5) % STYLES.length];
  const shirt = SHIRTS[(h >> 7) % SHIRTS.length];
  const glasses = (h >> 9) % 4 === 0;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      style={{ borderRadius: "50%", background: "#f3ecdf", flexShrink: 0 }}
      aria-hidden
    >
      {/* shoulders */}
      <path d="M10 64 q2 -16 22 -16 q20 0 22 16 Z" fill={shirt} stroke={INK} strokeWidth="2" />
      {/* neck */}
      <rect x="27" y="34" width="10" height="8" rx="3" fill={skin} stroke={INK} strokeWidth="1.6" />
      {/* head */}
      <circle cx="32" cy="26" r="15" fill={skin} stroke={INK} strokeWidth="2" />
      {/* hair */}
      {hairStyle === "bun" && <circle cx="32" cy="8" r="5.5" fill={hair} stroke={INK} strokeWidth="1.8" />}
      <circle cx="32" cy="21" r="16" fill={hair} stroke={INK} strokeWidth="2" />
      <circle cx="32" cy="25" r="13.6" fill={skin} />
      {hairStyle === "long" && (
        <>
          <rect x="14" y="24" width="5" height="18" rx="2.5" fill={hair} stroke={INK} strokeWidth="1.6" />
          <rect x="45" y="24" width="5" height="18" rx="2.5" fill={hair} stroke={INK} strokeWidth="1.6" />
        </>
      )}
      {/* face */}
      <circle cx="26.5" cy="26" r="1.9" fill={INK} />
      <circle cx="37.5" cy="26" r="1.9" fill={INK} />
      {glasses && (
        <g fill="none" stroke={INK} strokeWidth="1.8">
          <circle cx="26.5" cy="26" r="4.6" />
          <circle cx="37.5" cy="26" r="4.6" />
          <path d="M31 26 h2 M22 25 l-4 -1 M42 25 l4 -1" />
        </g>
      )}
      <path d="M28 32.5 q4 3.4 8 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="22.5" cy="30" r="2.2" fill="#e8b4a0" opacity="0.6" />
      <circle cx="41.5" cy="30" r="2.2" fill="#e8b4a0" opacity="0.6" />
    </svg>
  );
}
