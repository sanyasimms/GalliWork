import React from "react";
import { Star } from "lucide-react";

export default function Stars({ value, size = 14 }) {
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={i <= rounded ? "fill-gw-accent text-gw-accent" : "text-slate-300"}
        />
      ))}
    </span>
  );
}
