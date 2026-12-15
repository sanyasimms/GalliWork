import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Map as MapIcon, List, MapPin, SlidersHorizontal } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import { LOCALITIES, getLocality } from "../../data/localities";
import WorkerCard from "../../components/WorkerCard";
import MapView from "../../components/MapView";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import Chip from "../../components/ui/Chip";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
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

const LOCALITY_GROUPS = [
  { label: "Localities", types: ["locality"] },
  { label: "Hostels, PGs & homes", types: ["hostel", "pg", "apartment", "society"] },
];

export default function Discover() {
  const { workers, activeLocality, setActiveLocality } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [radius, setRadius] = useState(5);
  const [availability, setAvailability] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState("distance");
  const [view, setView] = useState("list");
  const [showFilters, setShowFilters] = useState(false);

  const category = params.get("category") || "all";
  const locality = getLocality(activeLocality);
  const localityIsArea = locality && locality.type !== "locality";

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
      if (!localityIsArea && locality && w.location !== locality.id) return false;
      if (w.distanceKm > radius) return false;
      if (availability !== "all" && w.availability !== availability) return false;
      if (w.rating < minRating) return false;
      if (maxPrice && w.rate > Number(maxPrice)) return false;
      if (verifiedOnly && !w.identityVerified) return false;
      if (q) {
        const cat = getCategory(category);
        const hay = [w.name, ...w.services, ...(cat ? [cat.name] : [])].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const by = {
      distance: (a, b) => a.distanceKm - b.distanceKm,
      rating: (a, b) => b.rating - a.rating,
      "price-asc": (a, b) => a.rate - b.rate,
      "price-desc": (a, b) => b.rate - a.rate,
    }[sort];
    return [...list].sort(by);
  }, [workers, category, locality, localityIsArea, radius, availability, minRating, maxPrice, verifiedOnly, query, sort]);

  return (
    <PageShell>
      <PageHeader
        title="Discover workers"
        subtitle={
          locality
            ? localityIsArea
              ? `Showing workers near ${locality.name} (${locality.type}) within ${radius} km.`
              : `Showing workers in ${locality.name} within ${radius} km.`
            : "Find trusted neighbourhood workers."
        }
      />

      {/* Location + search row */}
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Select value={activeLocality} onChange={(e) => setActiveLocality(e.target.value)} aria-label="Select locality">
          {LOCALITY_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {LOCALITIES.filter((l) => g.types.includes(l.type)).map((l) => (
                <option key={l.id} value={l.id}>{l.name} · {l.type}</option>
              ))}
            </optgroup>
          ))}
        </Select>
        <SearchInput value={query} onChange={setQuery} placeholder="Search services or workers…" />
        <div className="inline-flex rounded-btn border border-gw-border bg-gw-surface p-0.5">
          {[
            { id: "list", icon: List, label: "List" },
            { id: "map", icon: MapIcon, label: "Map" },
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-sm font-medium",
                view === v.id ? "bg-gw-primary text-white" : "text-gw-muted hover:text-gw-text"
              )}
            >
              <v.icon size={15} /> {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category chips */}
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        <Chip active={category === "all"} onClick={() => setCategory("all")}>All</Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</Chip>
        ))}
      </div>

      {/* Filter bar */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm font-medium text-gw-text hover:border-gw-primary"
        >
          <SlidersHorizontal size={15} /> Filters
          {(availability !== "all" || minRating > 0 || maxPrice || verifiedOnly) && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-primary px-1 text-[10px] font-bold text-white">!</span>
          )}
        </button>
        <Select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-auto" aria-label="Search radius">
          {[2, 3, 5].map((r) => <option key={r} value={r}>{r} km radius</option>)}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto" aria-label="Sort results">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Select>
        <span className="text-sm text-gw-muted">{results.length} worker{results.length === 1 ? "" : "s"} found</span>
      </div>

      {showFilters && (
        <div className="mt-3 grid gap-4 rounded-card border border-gw-border bg-gw-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gw-muted">Availability</label>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABILITY.map((a) => (
                <Chip key={a.id} active={availability === a.id} onClick={() => setAvailability(a.id)}>{a.label}</Chip>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gw-muted">Minimum rating</label>
            <div className="flex gap-1.5">
              {[0, 4, 4.5].map((r) => (
                <Chip key={r} active={minRating === r} onClick={() => setMinRating(r)}>{r === 0 ? "Any" : `${r}+`}</Chip>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="max-price" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gw-muted">Max rate (₹)</label>
            <input
              id="max-price"
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="e.g. 300"
              className="w-full rounded-btn border border-gw-border px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gw-text">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="h-4 w-4 accent-teal-700" />
              Verified workers only
            </label>
          </div>
        </div>
      )}

      {/* Results */}
      {results.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No workers match your filters"
            message="Try widening the radius, changing the locality, or clearing some filters."
          />
        </div>
      ) : view === "map" ? (
        <div className="mt-6 space-y-4">
          <div className="relative h-72 overflow-hidden rounded-card border border-gw-border shadow-card">
            <MapView workers={results} />
            <div className="absolute bottom-3 left-3 rounded-btn bg-white/90 px-3 py-1.5 text-xs font-medium text-gw-text shadow-card">
              <MapPin size={12} className="mr-1 inline" />
              {locality ? locality.name : "Selected area"} · {results.length} workers
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((w) => <WorkerCard key={w.id} worker={w} />)}
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((w) => <WorkerCard key={w.id} worker={w} />)}
        </div>
      )}
    </PageShell>
  );
}
