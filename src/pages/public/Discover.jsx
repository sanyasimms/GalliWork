import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { MapPin, SlidersHorizontal } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import WorkerCard from "../../components/WorkerCard";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import SearchInput from "../../components/ui/SearchInput";
import Chip from "../../components/ui/Chip";
import EmptyState from "../../components/ui/EmptyState";
import Modal from "../../components/ui/Modal";
import { distanceBetween, shortAddress, addressLine } from "../../lib/geo";
import { cx } from "../../components/ui/cx";

const AVAILABILITY = [
  { id: "all", label: "Any availability" },
  { id: "online", label: "Online now" },
  { id: "busy", label: "Busy" },
  { id: "offline", label: "Offline" },
];

const SORTS = [
  { id: "nearest", label: "Nearest first" },
  { id: "rating-desc", label: "Highest rated" },
  { id: "rating-asc", label: "Lowest rated" },
  { id: "price-asc", label: "Lowest price" },
  { id: "price-desc", label: "Highest price" },
  { id: "reviews", label: "Most reviewed" },
];

const DISTANCE_PRESETS = [2, 3, 4, 5];
const DEFAULT_FILTERS = { availability: "all", minRating: 0, minPrice: "", maxPrice: "", sort: "nearest", verifiedOnly: false };

export default function Discover() {
  const { workers, activeLocality, getPlace, activeAddress } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const qParam = params.get("q") || "";
  const [radius, setRadius] = useState(5);
  const [customKm, setCustomKm] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [availability, setAvailability] = useState(DEFAULT_FILTERS.availability);
  const [minRating, setMinRating] = useState(DEFAULT_FILTERS.minRating);
  const [minPrice, setMinPrice] = useState(DEFAULT_FILTERS.minPrice);
  const [maxPrice, setMaxPrice] = useState(DEFAULT_FILTERS.maxPrice);
  const [verifiedOnly, setVerifiedOnly] = useState(DEFAULT_FILTERS.verifiedOnly);
  const [sort, setSort] = useState(DEFAULT_FILTERS.sort);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState(null);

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
      if (minPrice && w.rate < Number(minPrice)) return false;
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
      nearest: (a, b) => distOf(a) - distOf(b),
      "rating-desc": (a, b) => b.rating - a.rating,
      "rating-asc": (a, b) => a.rating - b.rating,
      "price-asc": (a, b) => a.rate - b.rate,
      "price-desc": (a, b) => b.rate - a.rate,
      reviews: (a, b) => b.reviewCount - a.reviewCount,
    }[sort] || ((a, b) => distOf(a) - distOf(b));
    return [...list].sort(by);
  }, [workers, category, locality, localityIsArea, custLoc, radius, availability, minRating, minPrice, maxPrice, verifiedOnly, query, sort]);

  const activeFilterChips = [
    radius !== 5 && { key: "radius", label: `Within ${radius} km`, clear: () => { setRadius(5); setCustomKm(""); setCustomOpen(false); } },
    availability !== "all" && { key: "avail", label: AVAILABILITY.find((a) => a.id === availability)?.label, clear: () => setAvailability("all") },
    minRating > 0 && { key: "rating", label: `${minRating}+ ★`, clear: () => setMinRating(0) },
    minPrice && { key: "minp", label: `≥ ₹${minPrice}`, clear: () => setMinPrice("") },
    maxPrice && { key: "price", label: `≤ ₹${maxPrice}`, clear: () => setMaxPrice("") },
    sort !== "nearest" && { key: "sort", label: SORTS.find((s) => s.id === sort)?.label, clear: () => setSort("nearest") },
    verifiedOnly && { key: "verified", label: "Verified", clear: () => setVerifiedOnly(false) },
  ].filter(Boolean);

  const clearAllFilters = () => {
    setRadius(5); setCustomKm(""); setCustomOpen(false);
    setAvailability(DEFAULT_FILTERS.availability); setMinRating(DEFAULT_FILTERS.minRating);
    setMinPrice(DEFAULT_FILTERS.minPrice); setMaxPrice(DEFAULT_FILTERS.maxPrice);
    setSort(DEFAULT_FILTERS.sort); setVerifiedOnly(DEFAULT_FILTERS.verifiedOnly);
  };

  const filterCount = [availability !== "all", minRating > 0, minPrice, maxPrice, sort !== "nearest", verifiedOnly].filter(Boolean).length;

  const openFilters = () => {
    setDraft({ availability, minRating, minPrice, maxPrice, sort, verifiedOnly });
    setFilterOpen(true);
  };
  const applyFilters = () => {
    if (draft) {
      setAvailability(draft.availability); setMinRating(Number(draft.minRating) || 0);
      setMinPrice(draft.minPrice); setMaxPrice(draft.maxPrice);
      setSort(draft.sort); setVerifiedOnly(!!draft.verifiedOnly);
    }
    setFilterOpen(false);
  };
  const applyCustomDistance = () => {
    const v = Number(customKm);
    if (!Number.isFinite(v) || v <= 0) return;
    setRadius(v);
    setCustomOpen(false);
    setCustomKm("");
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

      {/* Filter toolbar — distance + single Filters button */}
      <div className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
        {/* Distance dropdown */}
        <div className="flex shrink-0 items-center gap-1.5">
          <select
            value={customOpen || !DISTANCE_PRESETS.includes(radius) ? "custom" : String(radius)}
            onChange={(e) => {
              if (e.target.value === "custom") { setCustomKm(""); setCustomOpen(true); }
              else { setRadius(Number(e.target.value)); setCustomOpen(false); setCustomKm(""); }
            }}
            aria-label="Distance"
            className="w-[7.5rem] rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm font-medium text-gw-text focus:border-gw-primary focus:outline-none"
          >
            {DISTANCE_PRESETS.map((r) => <option key={r} value={r}>{r} km</option>)}
            <option value="custom">Custom…</option>
          </select>
          {customOpen && (
            <span className="flex items-center gap-1">
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={customKm}
                onChange={(e) => setCustomKm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyCustomDistance()}
                placeholder="km"
                aria-label="Custom distance in km"
                className="w-20 rounded-btn border border-gw-border bg-gw-surface px-2.5 py-2 text-sm focus:border-gw-primary focus:outline-none"
              />
              <button
                onClick={applyCustomDistance}
                className="rounded-btn bg-gw-navy px-2.5 py-2 text-xs font-bold text-gw-cream hover:bg-gw-navy-dark"
              >
                Apply
              </button>
            </span>
          )}
        </div>

        {/* Single Filters button */}
        <button
          onClick={openFilters}
          className="inline-flex shrink-0 items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm font-semibold text-gw-navy hover:border-gw-primary"
        >
          <SlidersHorizontal size={15} /> Filters
          {filterCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-primary px-1 text-[10px] font-bold text-white">{filterCount}</span>
          )}
        </button>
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
      </div>

      {/* Results header */}
      <p className="mt-3 text-sm font-semibold text-gw-navy">
        {results.length} worker{results.length === 1 ? "" : "s"} found
      </p>

      {/* Worker grid */}
      {results.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No workers match your filters"
            message="Try widening the radius, changing the locality, or clearing some filters."
          />
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {results.map((w) => <WorkerCard key={w.id} worker={w} distanceKm={custLoc ? distanceBetween(custLoc, w) : undefined} />)}
        </div>
      )}

      {/* Filters modal */}
      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filters"
        footer={
          <>
            <button
              onClick={() => setDraft({ ...DEFAULT_FILTERS })}
              className="mr-auto rounded-btn px-3 py-2 text-sm font-semibold text-gw-muted hover:text-gw-navy"
            >
              Clear all
            </button>
            <button onClick={() => setFilterOpen(false)} className="rounded-btn border border-gw-border px-4 py-2 text-sm font-semibold text-gw-body hover:bg-gw-sand/50">
              Cancel
            </button>
            <button onClick={applyFilters} className="rounded-btn bg-gw-navy px-5 py-2 text-sm font-bold text-gw-cream hover:bg-gw-navy-dark">
              Apply filters
            </button>
          </>
        }
      >
        {draft && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gw-muted">Availability</p>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABILITY.map((a) => (
                  <Chip key={a.id} active={draft.availability === a.id} onClick={() => setDraft({ ...draft, availability: a.id })}>{a.label}</Chip>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gw-muted">Minimum rating</p>
              <div className="flex flex-wrap gap-1.5">
                {[0, 3, 4, 4.5].map((r) => (
                  <Chip key={r} active={Number(draft.minRating) === r} onClick={() => setDraft({ ...draft, minRating: r })}>
                    {r === 0 ? "Any rating" : `${r}+ stars`}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gw-muted">Price range (₹)</p>
              <div className="flex items-center gap-2">
                <input
                  type="number" min="0" value={draft.minPrice}
                  onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })}
                  placeholder="Min"
                  aria-label="Minimum price"
                  className="w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
                />
                <span className="text-gw-muted">–</span>
                <input
                  type="number" min="0" value={draft.maxPrice}
                  onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })}
                  placeholder="Max"
                  aria-label="Maximum price"
                  className="w-full rounded-btn border border-gw-border bg-gw-surface px-3 py-2 text-sm focus:border-gw-primary focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gw-muted">Sort by</p>
              <div className="space-y-1">
                {SORTS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setDraft({ ...draft, sort: s.id })}
                    className={cx(
                      "flex w-full items-center gap-2 rounded-btn border px-3 py-2 text-left text-sm font-medium transition-colors",
                      draft.sort === s.id ? "border-gw-navy bg-gw-sand/50 text-gw-navy" : "border-gw-border text-gw-body hover:border-gw-sage"
                    )}
                  >
                    <span className={cx("h-3.5 w-3.5 shrink-0 rounded-full border-2", draft.sort === s.id ? "border-gw-navy bg-gw-navy" : "border-gw-border")} />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-gw-text">
              <input type="checkbox" checked={!!draft.verifiedOnly} onChange={(e) => setDraft({ ...draft, verifiedOnly: e.target.checked })} className="h-4 w-4 accent-gw-primary" />
              Verified workers only
            </label>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
