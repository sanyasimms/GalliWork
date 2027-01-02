import React from "react";
import { Search } from "lucide-react";

export default function SearchInput({ value, onChange, placeholder = "Search..." }) {
  return (
    <div className="relative">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gw-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-btn border border-gw-border bg-gw-surface py-2 pl-9 pr-3 text-sm focus:outline-none focus:border-gw-primary focus:ring-2 focus:ring-gw-primary/30"
      />
    </div>
  );
}
