import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Map as MapIcon, List, MapPin, SlidersHorizontal } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import WorkerCard from "../../components/WorkerCard";
import MapView from "../../components/MapView";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import SearchInput from "../../components/ui/SearchInput";
import Chip from "../../components/ui/Chip";
import EmptyState from "../../components/ui/EmptyState";
import { distanceBetween, shortAddress, addressLine } from "../../lib/geo";
import { cx } from "../../components/ui/cx";

const AVAILABILITY = [
  { id: "all", label: "Any availability" },
  { id: "online", label: "Online now" },
  { id: "busy", label: "Busy" },
  { id: "offline", label: "Offline" },
];

const SORTS = [
  { id: "distance", label: "Nearest first" },
  { id: "rating", label: "Highest rated" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
];

export default function Discover() {
  const { workers, activeLocality, getPlace, activeAddress } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const qParam = params.get("q") || "";
  const [radius, setRadius] = useState(5);
  const [availability, setAvailability] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState("distance");
  const [view, setView] = useState("list");
  const [showFilters, setShowFilters] = useState(false);

  const category = params.get("category") || "all";

  useEffect(() => {
    if (qParam) setQuery(qParam);
  }, [qParam]);
  const locality = getPlace(activeLocality);
  const localityIsArea = locality && locality.type !== "locality";
  // Precise customer coordinates win over the coarse locality match.
  const custLoc = activeAddress && activeAddress.lat != null ? activeAddress : null;

  const setCategory = (id) => {
    const next = new URLSearchParams(params);
    if (id === "all") next.delete("category");
    else next.set("category", id);
    setParams(next, { replace: true });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = workers.filter((w) => {
      if (category !== "all" && !w.categories.includes(category)) return false;
      if (custLoc) {
        // Distance-based discovery: customer coords vs worker coords,
        // bounded by both the customer's radius and the worker's service radius.
        const dist = distanceBetween(custLoc, w);
        if (dist == null || dist > radius || dist > (w.radiusKm ?? radius)) return false;
      } else {
        if (!localityIsArea && locality && w.location !== locality.id) return false;
        if (w.distanceKm > radius) return false;
      }
      if (availability !== "all" && w.availability !== availability) return false;
      if (w.rating < minRating) return false;
      if (maxPrice && w.rate > Number(maxPrice)) return false;
      if (verifiedOnly && !w.identityVerified) return false;
      // Registered workers stay hidden until admin verification is approved.
      if (w.userId && !w.identityVerified) return false;
      if (q) {
        const cat = getCategory(category);
        const hay = [w.name, ...w.services, ...(cat ? [cat.name] : [])].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const distOf = (w) => (custLoc ? distanceBetween(custLoc, w) : w.distanceKm);
    const by = {
      distance: (a, b) => distOf(a) - distOf(b),
      rating: (a, b) => b.rating - a.rating,
      "price-asc": (a, b) => a.rate - b.rate,
      "price-desc": (a, b) => b.rate - a.rate,
    }[sort];
    return [...list].sort(by);
  }, [workers, category, locality, localityIsArea, custLoc, radius, availability, minRating, maxPrice, verifiedOnly, query, sort]);

  const activeFilterChips = [
    radius !== 5 && { key: "radius", label: `Within ${radius} km`, clear: () => setRadius(5) },
    availability !== "all" && { key: "avail", label: AVAILABILITY.find((a) => a.id === availability)?.label, clear: () => setAvailability("all") },
    minRating > 0 && { key: "rating", label: `${minRating}+ ★`, clear: () => setMinRating(0) },
    maxPrice && { key: "price", label: `≤ ₹${maxPrice}`, clear: () => setMaxPrice("") },
    verifiedOnly && { key: "verified", label: "Verified", clear: () => setVerifiedOnly(false) },
  ].filter(Boolean);

  const clearAllFilters = () => {
    setRadius(5); setAvailability("all"); setMinRating(0); setMaxPrice(""); setVerifiedOnly(false);
  };

  return (
    <PageShell>
      <PageHeader
        title="Discover workers"
        subtitle="Find trusted neighbourhood workers."
      />

      {/* Global service location — informational only; change it from the header */}
      {(custLoc || locality) && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-gw-muted">
          <MapPin size={14} className="text-gw-sage" />
          Showing workers near{" "}
          <span className="font-semibold text-gw-navy">
            {custLoc ? `${activeAddress.label} · ${addressLine(activeAddress) || shortAddress(activeAddress)}` : locality.name}
          </span>
        </p>
      )}

      {/* Search */}
      <div className="mt-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search services or workers…" />
      </div>

      {/* Category chips */}
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <Chip active={category === "all"} onClick={() => setCategory("all")}>All</Chip>
        {CATEGORIES.filter((c) => c.active !== false).map((c) => (
          <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</Chip>
        ))}
      </div>

      {/* Compact filter toolbar — one row on desktop */}
      <div className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
        <select
          value={radius}
          onChange={(e) => setRadius(Number(e.target.value))}
          aria-label="Search radius"
          className="w-[5.5rem] shrink-0 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm text-gw-text focus:border-gw-primary focus:outline-none"
        >
          {[2, 3, 5].map((r) => <option key={r} value={r}>{r} km</option>)}
        </select>
        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          aria-label="Availability"
          className="w-32 shrink-0 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm text-gw-text focus:border-gw-primary focus:outline-none"
        >
          {AVAILABILITY.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
        <select
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          aria-label="Minimum rating"
          className="w-28 shrink-0 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm text-gw-text focus:border-gw-primary focus:outline-none"
        >
          <option value={0}>Any rating</option>
          <option value={4}>4.0+ ★</option>
          <option value={4.5}>4.5+ ★</option>
        </select>
        <input
          type="number"
          min="0"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="Max ₹"
          aria-label="Maximum rate"
          className="w-24 shrink-0 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm focus:border-gw-primary focus:outline-none"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort results"
          className="w-40 shrink-0 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm text-gw-text focus:border-gw-primary focus:outline-none"
        >
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>

        {/* Advanced filters popover */}
        <div className="relative shrink-0">
          <button
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm font-medium text-gw-text hover:border-gw-primary"
          >
            <SlidersHorizontal size={15} /> More
            {verifiedOnly && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-primary px-1 text-[10px] font-bold text-white">1</span>
            )}
          </button>
          {showFilters && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowFilters(false)} />
              <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-card border border-gw-border bg-gw-surface p-4 shadow-pop">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gw-text">
                  <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="h-4 w-4 accent-gw-primary" />
                  Verified workers only
                </label>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Active filter chips + result meta */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {activeFilterChips.map((c) => (
          <button
            key={c.key}
            onClick={c.clear}
            className="inline-flex items-center gap-1.5 rounded-full border border-gw-navy/30 bg-gw-sand/50 px-2.5 py-1 text-xs font-semibold text-gw-navy hover:bg-gw-sand"
          >
            {c.label} <span className="text-gw-muted">×</span>
          </button>
        ))}
        {activeFilterChips.length > 0 && (
          <button onClick={clearAllFilters} className="text-xs font-semibold text-gw-muted underline-offset-2 hover:text-gw-navy hover:underline">
            Clear all
          </button>
        )}
        <span className="ml-auto text-sm text-gw-muted">{results.length} worker{results.length === 1 ? "" : "s"}</span>
        <div className="inline-flex shrink-0 rounded-btn border border-gw-border bg-gw-surface p-0.5">
          {[
            { id: "list", icon: List, label: "List" },
            { id: "map", icon: MapIcon, label: "Map" },
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium",
                view === v.id ? "bg-gw-primary text-white" : "text-gw-muted hover:text-gw-text"
              )}
            >
              <v.icon size={15} /> {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {results.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No workers match your filters"
            message="Try widening the radius, changing the locality, or clearing some filters."
          />
        </div>
      ) : view === "map" ? (
        <div className="mt-4 space-y-4">
          <div className="relative h-72 overflow-hidden rounded-card border border-gw-border shadow-card">
            <MapView workers={results} />
            <div className="absolute bottom-3 left-3 rounded-btn bg-white/90 px-3 py-1.5 text-xs font-medium text-gw-text shadow-card">
              <MapPin size={12} className="mr-1 inline" />
              {activeAddress ? shortAddress(activeAddress) : locality ? locality.name : "Selected area"} · {results.length} workers
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((w) => <WorkerCard key={w.id} worker={w} distanceKm={custLoc ? distanceBetween(custLoc, w) : undefined} />)}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((w) => <WorkerCard key={w.id} worker={w} distanceKm={custLoc ? distanceBetween(custLoc, w) : undefined} />)}
        </div>
      )}

    </PageShell>
  );
}
