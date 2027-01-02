import React from "react";
import CategoryScene from "../illustrations/CategoryScene";
import { cx } from "./cx";

// Sand/cream tiles containing the cohesive category scene illustrations.
const NAVY = "text-gw-navy";
const SAGE = "text-gw-sage";
const SAND = "text-[#8a7b63]";
const INK = "text-gw-body";

const TINTS = {
  ironing:     { bg: "bg-gw-sand",   fg: NAVY },
  tailors:     { bg: "bg-gw-rose",   fg: SAND },
  plumbers:    { bg: "bg-gw-sky",    fg: INK },
  electricians:{ bg: "bg-gw-butter", fg: NAVY },
  maids:       { bg: "bg-gw-mint",   fg: SAGE },
  carpenters:  { bg: "bg-gw-peach",  fg: SAND },
  act:         { bg: "bg-gw-sky",    fg: NAVY },
  ro:          { bg: "bg-gw-mint",   fg: INK },
  appliance:   { bg: "bg-gw-lilac",  fg: NAVY },
  cobblers:    { bg: "bg-gw-butter", fg: SAGE },
  laundry:     { bg: "bg-gw-rose",   fg: INK },
  cooks:       { bg: "bg-gw-peach",  fg: NAVY },
  painters:    { bg: "bg-gw-lilac",  fg: SAGE },
  mobile:      { bg: "bg-gw-mint",   fg: NAVY },
};

const FALLBACKS = [
  { bg: "bg-gw-sand", fg: NAVY },
  { bg: "bg-gw-peach", fg: INK },
  { bg: "bg-gw-mint", fg: SAGE },
  { bg: "bg-gw-butter", fg: NAVY },
  { bg: "bg-gw-rose", fg: SAND },
  { bg: "bg-gw-lilac", fg: INK },
];

function tintFor(id) {
  if (TINTS[id]) return TINTS[id];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FALLBACKS[h % FALLBACKS.length];
}

export default function CategoryArt({ category, size = "md", className }) {
  const tint = tintFor(category.id);
  const dims = {
    sm: "h-10 w-10 rounded-xl",
    md: "h-14 w-14 rounded-2xl",
    lg: "h-16 w-16 rounded-2xl",
  }[size] || "h-14 w-14 rounded-2xl";

  return (
    <span className={cx("relative inline-flex shrink-0 items-center justify-center overflow-hidden", dims, tint.bg, className)}>
      {/* soft decorative circles */}
      <span className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-white/60" />
      <span className="absolute -bottom-2 -left-1 h-4 w-4 rounded-full bg-white/50" />
      <span className="relative h-[86%] w-[86%]">
        <CategoryScene id={category.id} className="h-full w-full" />
      </span>
    </span>
  );
}
