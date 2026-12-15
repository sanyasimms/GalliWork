import React from "react";
import { Loader2 } from "lucide-react";

export default function Spinner({ size = 20 }) {
  return <Loader2 size={size} className="animate-spin" aria-label="Loading" />;
}
