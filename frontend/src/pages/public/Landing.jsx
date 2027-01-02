import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Search, MapPin, ArrowRight, ChevronDown, BadgeCheck, Star,
  Wrench, MessageCircle, Banknote, ShieldCheck, Clock,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import WorkerCard from "../../components/WorkerCard";
import AddressModal from "../../components/address/AddressModal";
import CategoryArt from "../../components/ui/CategoryArt";
import CategoryScene from "../../components/illustrations/CategoryScene";
import PromoArt from "../../components/illustrations/PromoArt";
import Button from "../../components/ui/Button";
import { shortAddress } from "../../lib/geo";
import { workersApi } from "../../lib/api";
import { mapWorker, categorySlugByName } from "../../lib/workers";
import { cx } from "../../components/ui/cx";

const SHORT_NAMES = {
  ironing: "Ironing", tailors: "Tailoring", plumbers: "Plumbing",
  electricians: "Electrical", maids: "Maid Services", carpenters: "Carpentry",
  act: "AC Repair", ro: "RO Repair", appliance: "Appliance Repair",
  cobblers: "Cobblers", laundry: "Laundry", cooks: "Home Cooks",
  painters: "Painting", mobile: "Mobile Repair",
};

// Featured marketplace tiles — each groups real catalog categories and links
// to discovery filtered by that group (comma-separated slugs).
const FEATURED = [
  {
    title: "Home Repairs",
    sub: "Plumbing, electrical & carpentry",
    cats: ["plumbers", "electricians", "carpenters"],
    tint: "bg-gw-sky",
  },
  {
    title: "Tailoring & Clothing",
    sub: "Tailoring, alterations & ironing",
    cats: ["tailors", "ironing", "laundry"],
    tint: "bg-gw-rose",
  },
  {
    title: "Home Care",
    sub: "Cleaning, cooking & appliance repair",
    cats: ["maids", "cooks", "appliance"],
    tint: "bg-gw-mint",
  },
];

const HOW_IT_WORKS = [
  { icon: Search, title: "Search", sub: "Find verified local professionals" },
  { icon: MessageCircle, title: "Book & chat", sub: "Confirm details directly with your pro" },
  { icon: Banknote, title: "Pay after the job", sub: "Cash or UPI — no commission" },
];

function HScroll({ children }) {
  return (
    <div className="overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex gap-4 px-4 sm:px-6 lg:max-w-7xl lg:mx-auto">{children}</div>
    </div>
  );
}

export default function Landing() {
  const {
    activeAddress, catalogCategories, catalogStatus,
  } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const searchRef = useRef(null);

  const activeCategories = useMemo(
    () => catalogCategories.filter((c) => c.active !== false),
    [catalogCategories]
  );
  const catById = useMemo(() => Object.fromEntries(activeCategories.map((c) => [c.id, c])), [activeCategories]);
  const slugByName = useMemo(() => categorySlugByName(catalogCategories), [catalogCategories]);

  // ---- real verified professionals for the "near you" rail ----
  const [pros, setPros] = useState([]);
  const [prosStatus, setProsStatus] = useState("loading");
  useEffect(() => {
    let alive = true;
    setProsStatus("loading");
    workersApi.discover("?page=1&page_size=12")
      .then(async (res) => {
        const items = res.items || [];
        const enriched = await Promise.all(items.map(async (w) => {
          const [svcs, locs] = await Promise.all([
            workersApi.services(w.id).catch(() => []),
            workersApi.locations(w.id).catch(() => []),
          ]);
          return mapWorker(w, svcs, locs, slugByName);
        }));
        enriched.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        if (alive) { setPros(enriched.slice(0, 8)); setProsStatus("ready"); }
      })
      .catch(() => { if (alive) { setPros([]); setProsStatus("error"); } });
    return () => { alive = false; };
  }, [slugByName]);

  // ---- search suggestions: matching categories + service names ----
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const cats = activeCategories
      .filter((c) => c.name.toLowerCase().includes(q) || (c.services || []).some((s) => s.toLowerCase().includes(q)))
      .slice(0, 4)
      .map((c) => ({ type: "category", id: c.id, label: c.name, sub: SHORT_NAMES[c.id] || "" }));
    const svcs = [];
    for (const c of activeCategories) {
      for (const s of c.services || []) {
        if (s.toLowerCase().includes(q)) svcs.push({ type: "service", id: s, label: s, sub: c.name });
      }
    }
    return [...cats, ...svcs.slice(0, 5)].slice(0, 7);
  }, [query, activeCategories]);

  useEffect(() => {
    const onDoc = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setSuggestOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const submitSearch = (e) => {
    e?.preventDefault();
    const q = query.trim();
    setSuggestOpen(false);
    navigate(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  const pickSuggestion = (s) => {
    setQuery("");
    setSuggestOpen(false);
    if (s.type === "category") navigate(`/discover?category=${s.id}`);
    else navigate(`/discover?q=${encodeURIComponent(s.label)}`);
  };

  const featuredCards = FEATURED
    .map((f) => ({ ...f, cats: f.cats.filter((id) => catById[id]) }))
    .filter((f) => f.cats.length > 0);

  return (
    <div className="pb-14">
      {/* ================= HERO ================= */}
      <section className="bg-gw-navy text-gw-cream">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:pb-20 lg:pt-16">
          {/* Copy + search */}
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gw-cream/25 bg-gw-cream/10 px-3 py-1 text-xs font-bold">
              <ShieldCheck size={13} className="text-gw-sand" /> Verified local professionals · zero commission
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Your neighbourhood,<br />taken care of.
            </h1>
            <p className="mt-3 max-w-lg text-base text-gw-cream/75 sm:text-lg">
              Find trusted professionals for everything your home needs.
            </p>

            {/* Location + service search — two prominent controls */}
            <form onSubmit={submitSearch} className="relative mt-7">
              <div className="flex flex-col gap-2 rounded-3xl bg-gw-cream p-2 shadow-pop sm:flex-row sm:items-stretch">
                {/* Location selector */}
                <button
                  type="button"
                  onClick={() => setAddressOpen(true)}
                  className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-gw-sand/40 sm:w-64 sm:shrink-0"
                  aria-label="Select your location"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gw-navy text-gw-cream">
                    <MapPin size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gw-muted">
                      {activeAddress?.label || "Location"}
                    </span>
                    <span className="block truncate text-sm font-bold text-gw-navy">
                      {activeAddress ? shortAddress(activeAddress) : "Select your location"}
                    </span>
                  </span>
                  <ChevronDown size={16} className="ml-auto shrink-0 text-gw-muted" />
                </button>

                <div className="hidden w-px self-stretch bg-gw-border sm:block" />

                {/* Service search */}
                <div ref={searchRef} className="relative flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5">
                  <Search size={19} className="shrink-0 text-gw-muted" />
                  <input
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setSuggestOpen(true); }}
                    onFocus={() => setSuggestOpen(true)}
                    placeholder="Search for a service or worker…"
                    className="w-full bg-transparent py-2.5 text-base font-medium text-gw-navy placeholder:font-normal placeholder:text-gw-muted focus:outline-none"
                    aria-label="Search services or workers"
                  />
                  <Button type="submit" className="hidden shrink-0 rounded-xl px-6 sm:inline-flex">Search</Button>
                </div>
              </div>

              {/* Suggestions */}
              {suggestOpen && suggestions.length > 0 && (
                <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-gw-border bg-gw-surface shadow-pop">
                  {suggestions.map((s, i) => (
                    <button
                      key={`${s.type}-${s.id}-${i}`}
                      type="button"
                      onClick={() => pickSuggestion(s)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gw-cream"
                    >
                      <span className={cx(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        s.type === "category" ? "bg-gw-sand/50 text-gw-navy" : "bg-gw-mint text-gw-navy"
                      )}>
                        {s.type === "category" ? <Wrench size={16} /> : <Search size={15} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-gw-navy">{s.label}</span>
                        <span className="block truncate text-xs text-gw-muted">{s.sub}</span>
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gw-muted">
                        {s.type === "category" ? "Category" : "Service"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </form>

            {/* Popular quick searches */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-gw-cream/60">Popular:</span>
              {["Plumber", "AC repair", "Tailor", "Maid", "Electrician"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => navigate(`/discover?q=${encodeURIComponent(t)}`)}
                  className="rounded-full border border-gw-cream/25 bg-gw-cream/10 px-3 py-1.5 text-xs font-semibold text-gw-cream transition-colors hover:bg-gw-cream/20"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Hero visual — composed brand illustration (no stock photos) */}
          <div className="relative mx-auto hidden w-full max-w-md lg:block" aria-hidden>
            <div className="relative overflow-hidden rounded-[2rem] border border-gw-cream/15 bg-gw-cream/10 p-8">
              <PromoArt kind="workers" className="mx-auto h-56 w-56" />
              {/* floating verified badge */}
              <div className="absolute left-5 top-5 flex items-center gap-2 rounded-2xl bg-gw-surface px-3.5 py-2.5 shadow-pop">
                <BadgeCheck size={18} className="text-gw-navy" />
                <div>
                  <p className="text-xs font-extrabold text-gw-navy">ID verified</p>
                  <p className="text-[10px] text-gw-muted">Every professional checked</p>
                </div>
              </div>
              {/* floating rating card */}
              <div className="absolute bottom-5 right-5 flex items-center gap-2 rounded-2xl bg-gw-surface px-3.5 py-2.5 shadow-pop">
                <Star size={16} className="fill-gw-sand text-gw-sand" />
                <div>
                  <p className="text-xs font-extrabold text-gw-navy">4.8 avg rating</p>
                  <p className="text-[10px] text-gw-muted">from neighbour reviews</p>
                </div>
              </div>
              {/* floating category chips */}
              <div className="absolute -bottom-4 left-8 flex items-center gap-2 rounded-2xl bg-gw-navy px-3.5 py-2.5 shadow-pop ring-1 ring-gw-cream/20">
                <CategoryArt category={catById.plumbers || { id: "plumbers" }} size="sm" />
                <span className="text-xs font-bold text-gw-cream">Plumber · ₹300 visit</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* ================= FEATURED SERVICE CARDS ================= */}
        {featuredCards.length > 0 && (
          <section className="-mt-8 relative z-10">
            <div className="grid gap-4 md:grid-cols-3">
              {featuredCards.map((f) => (
                <Link
                  key={f.title}
                  to={`/discover?category=${f.cats.join(",")}`}
                  className="group relative overflow-hidden rounded-[1.75rem] border border-gw-border bg-gw-surface p-6 shadow-pop transition-all hover:-translate-y-1"
                >
                  {/* illustration row */}
                  <div className="flex items-end justify-between gap-2">
                    <div className={cx("flex h-28 flex-1 items-center justify-center rounded-2xl", f.tint)}>
                      <div className="flex items-end">
                        {f.cats.slice(0, 3).map((id, i) => (
                          <div
                            key={id}
                            className={cx("h-16 w-16 overflow-hidden rounded-2xl bg-gw-surface/80 shadow-card", i > 0 && "-ml-4")}
                            style={{ zIndex: 3 - i }}
                          >
                            <CategoryScene id={id} className="h-full w-full p-1" />
                          </div>
                        ))}
                      </div>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gw-navy text-gw-cream transition-transform group-hover:translate-x-1">
                      <ArrowRight size={17} />
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold text-gw-navy">{f.title}</h3>
                  <p className="mt-1 text-sm text-gw-muted">{f.sub}</p>
                  <p className="mt-3 text-xs font-bold text-gw-navy">
                    {f.cats.map((id) => SHORT_NAMES[id] || catById[id]?.name).join(" · ")}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ================= EXPLORE CATEGORIES ================= */}
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-gw-navy sm:text-3xl">Explore categories</h2>
              <p className="mt-1 text-sm text-gw-muted">
                {catalogStatus === "ready" ? `${activeCategories.length} everyday services near you` : "Loading services…"}
              </p>
            </div>
            <Link to="/categories" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-gw-navy hover:text-gw-sage">
              View all <ArrowRight size={15} />
            </Link>
          </div>

          {catalogStatus === "loading" && (
            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-card border border-gw-border bg-gw-surface" />
              ))}
            </div>
          )}
          {catalogStatus === "error" && (
            <p className="mt-5 rounded-card border border-gw-border bg-gw-surface p-4 text-sm text-gw-danger">
              Could not load categories. Please try again later.
            </p>
          )}
          {catalogStatus === "ready" && (
            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {activeCategories.map((c) => (
                <Link
                  key={c.id}
                  to={`/discover?category=${c.id}`}
                  className="group flex flex-col items-center gap-2.5 rounded-card border border-gw-border bg-gw-surface px-2 py-4 text-center shadow-card transition-all hover:-translate-y-0.5 hover:border-gw-sand hover:shadow-pop"
                >
                  <CategoryArt category={c} size="lg" className="transition-transform group-hover:scale-105" />
                  <span className="text-xs font-bold leading-tight text-gw-navy">{SHORT_NAMES[c.id] || c.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* ================= POPULAR NEARBY PROFESSIONALS ================= */}
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-gw-navy sm:text-3xl">Popular professionals</h2>
              <p className="mt-1 text-sm text-gw-muted">Verified workers trusted by neighbours</p>
            </div>
            <Link to="/discover" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-gw-navy hover:text-gw-sage">
              View all <ArrowRight size={15} />
            </Link>
          </div>

          {prosStatus === "loading" && (
            <HScroll>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-64 w-72 shrink-0 animate-pulse rounded-card border border-gw-border bg-gw-surface" />
              ))}
            </HScroll>
          )}
          {prosStatus === "error" && (
            <p className="mt-5 rounded-card border border-gw-border bg-gw-surface p-4 text-sm text-gw-muted">
              Professionals are unavailable right now — browse all services instead.
            </p>
          )}
          {prosStatus === "ready" && pros.length === 0 && (
            <p className="mt-5 rounded-card border border-gw-border bg-gw-surface p-4 text-sm text-gw-muted">
              No verified professionals listed yet — check back soon.
            </p>
          )}
          {prosStatus === "ready" && pros.length > 0 && (
            <div className="mt-5">
              <HScroll>
                {pros.map((w) => (
                  <div key={w.id} className="w-72 shrink-0">
                    <WorkerCard worker={w} />
                  </div>
                ))}
              </HScroll>
            </div>
          )}
        </section>

        {/* ================= HOW IT WORKS ================= */}
        <section className="mt-14">
          <div className="overflow-hidden rounded-[1.75rem] bg-gw-cream">
            <div className="grid gap-6 px-6 py-8 sm:grid-cols-3 sm:px-10">
              {HOW_IT_WORKS.map(({ icon: Icon, title, sub }, i) => (
                <div key={title} className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gw-navy text-gw-cream">
                    <Icon size={20} />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-gw-navy">
                      <span className="mr-1.5 text-gw-sage">{i + 1}.</span>{title}
                    </p>
                    <p className="mt-0.5 text-sm text-gw-muted">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= EMERGENCY CTA ================= */}
        <section className="mt-8 overflow-hidden rounded-[1.75rem] bg-gw-navy">
          <div className="flex flex-col gap-5 px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div className="flex items-center gap-4">
              <PromoArt kind="emergency" className="h-20 w-20 shrink-0 rounded-2xl bg-gw-cream/10 p-1" />
              <div>
                <p className="text-base font-extrabold text-gw-cream sm:text-lg">Need urgent help?</p>
                <p className="mt-0.5 text-sm text-gw-cream/70">
                  Emergency repairs, fast — for life-threatening emergencies call 112
                </p>
              </div>
            </div>
            <Link to="/emergency" className="shrink-0">
              <Button className="bg-gw-cream text-gw-navy hover:bg-white">
                Get urgent help <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        </section>

        {/* ================= PARTNER CTA ================= */}
        <section className="mt-8 flex flex-col items-start justify-between gap-4 rounded-[1.75rem] border border-gw-border bg-gw-surface px-6 py-7 sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-xl font-extrabold text-gw-navy">Are you a skilled professional?</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-gw-muted">
              <Clock size={14} className="text-gw-sage" /> Join GalliWork and get discovered by neighbours — zero commission.
            </p>
          </div>
          <Link to="/partner/signup">
            <Button className="bg-gw-navy text-gw-cream hover:bg-gw-navy-dark">
              Become a Partner <ArrowRight size={15} />
            </Button>
          </Link>
        </section>
      </div>

      <AddressModal open={addressOpen} onClose={() => setAddressOpen(false)} />
    </div>
  );
}
