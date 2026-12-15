import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Search, MapPin, ArrowRight, Heart, Siren, LayoutGrid,
  CalendarDays, Calculator, Users, Clock, RefreshCw,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import { CATEGORIES, getCategory } from "../../data/categories";
import WorkerCard from "../../components/WorkerCard";
import AddressModal from "../../components/address/AddressModal";
import { distanceBetween, shortAddress } from "../../lib/geo";
import CategoryArt from "../../components/ui/CategoryArt";
import Avatar from "../../components/ui/Avatar";
import Badge from "../../components/ui/Badge";
import Stars from "../../components/ui/Stars";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { OPEN_STATUSES } from "../../components/BookingBits";
import PromoArt from "../../components/illustrations/PromoArt";
import { cx } from "../../components/ui/cx";

const SHORT_NAMES = {
  ironing: "Ironing", tailors: "Tailoring", plumbers: "Plumbing",
  electricians: "Electrical", maids: "Maid Services", carpenters: "Carpentry",
  act: "AC Repair", ro: "RO Repair", appliance: "Appliance Repair",
  cobblers: "Cobblers", laundry: "Laundry", cooks: "Home Cooks",
  painters: "Painting", mobile: "Mobile Repair",
};

const QUICK_ACTIONS = [
  { to: "/discover", label: "All Services", icon: LayoutGrid },
  { to: "/emergency", label: "Emergency", icon: Siren, accent: true },
  { to: "/customer/bookings", label: "My Bookings", icon: CalendarDays },
  { to: "/customer/favourites", label: "Favourites", icon: Heart },
  { to: "/customer/subscriptions", label: "Subscriptions", icon: RefreshCw },
  { to: "/price-estimator", label: "Price Estimator", icon: Calculator },
  { to: "/discover", label: "Nearby Workers", icon: Users },
];

const PROMO_BANNERS = [
  { kind: "emergency", title: "Emergency repairs", sub: "Urgent help, fast", to: "/emergency", tone: "bg-gw-navy text-gw-cream" },
  { kind: "cleaning", title: "Home cleaning", sub: "Maid & deep-clean services", to: "/discover?category=maids", tone: "bg-gw-mint text-gw-navy" },
  { kind: "chores", title: "Daily household", sub: "Cooking, ironing, laundry & more", to: "/discover?category=cooks", tone: "bg-gw-sand/60 text-gw-navy" },
  { kind: "workers", title: "Trusted workers", sub: "Verified pros near you", to: "/discover", tone: "bg-gw-cream border border-gw-border text-gw-navy" },
];

function HScroll({ children }) {
  return (
    <div className="overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex gap-4 px-4 sm:px-6 lg:max-w-7xl lg:mx-auto">{children}</div>
    </div>
  );
}

function SectionHead({ title, subtitle, to, action }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-extrabold text-gw-navy sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-gw-muted">{subtitle}</p>}
      </div>
      {to && (
        <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-gw-navy hover:text-gw-sage">
          {action || "View all"} <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}

export default function Landing() {
  const {
    workers, bookings, favourites, getWorker, activeLocality, setActiveLocality,
    subscriptions, myCustomerId, getPlace, activeAddress,
  } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [addressOpen, setAddressOpen] = useState(false);

  const locality = getPlace(activeLocality);
  const activeCategories = CATEGORIES.filter((c) => c.active !== false);

  const custLoc = activeAddress && activeAddress.lat != null ? activeAddress : null;
  const topRated = useMemo(
    () => {
      const list = [...workers];
      if (custLoc) list.sort((a, b) => distanceBetween(custLoc, a) - distanceBetween(custLoc, b));
      else list.sort((a, b) => b.rating - a.rating || a.distanceKm - b.distanceKm);
      return list.slice(0, 8);
    },
    [workers, custLoc]
  );
  const recommended = useMemo(() => {
    const favs = favourites.map(getWorker).filter(Boolean);
    const rest = [...workers].sort((a, b) => b.rating - a.rating).filter((w) => !favourites.includes(w.id));
    return [...favs, ...rest].slice(0, 6);
  }, [workers, favourites, getWorker]);
  const myBookings = bookings.filter((b) => b.customerId === myCustomerId);
  const recentBookings = myBookings.slice(0, 4);
  const activeSubs = subscriptions.filter((s) => s.customerId === myCustomerId && s.status === "active").slice(0, 2);

  const minRateFor = (catId) => {
    const rates = workers.filter((w) => w.categories.includes(catId)).map((w) => w.rate);
    return rates.length ? Math.min(...rates) : null;
  };

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(query.trim() ? `/discover?q=${encodeURIComponent(query.trim())}` : "/discover");
  };

  return (
    <div className="pb-10">
      {/* ===== Compact hero + search ===== */}
      <section className="bg-gw-cream">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 sm:pt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold leading-tight text-gw-navy sm:text-4xl">
                Your neighbourhood, taken care of.
              </h1>
              <p className="mt-1 text-sm text-gw-body sm:text-base">
                Trusted local professionals for all your everyday needs.
              </p>
            </div>
            <Badge className="hidden bg-gw-sand/70 text-gw-navy sm:inline-flex">Zero commission · Pay directly</Badge>
          </div>

          {/* Search */}
          <form onSubmit={submitSearch} className="mt-5">
            <div className="flex flex-col gap-2 rounded-2xl border border-gw-border bg-gw-surface p-1.5 shadow-card sm:flex-row sm:items-center sm:rounded-full">
              <button
                type="button"
                onClick={() => setAddressOpen(true)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left sm:w-auto sm:border-r sm:border-gw-border sm:pr-4"
                aria-label="Change service location"
              >
                <MapPin size={16} className="shrink-0 text-gw-sage" />
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase leading-tight text-gw-muted">
                    {activeAddress?.label || "Deliver to"}
                  </span>
                  <span className="block max-w-40 truncate text-sm font-semibold text-gw-body sm:max-w-52">
                    {activeAddress ? shortAddress(activeAddress) : "Set location"}
                  </span>
                </span>
              </button>
              <div className="flex flex-1 items-center gap-2 px-3">
                <Search size={17} className="shrink-0 text-gw-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search for a service or worker…"
                  className="w-full bg-transparent py-2 text-base text-gw-body placeholder:text-gw-muted focus:outline-none"
                />
              </div>
              <Button type="submit" className="rounded-xl px-6 sm:rounded-full">Search</Button>
            </div>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* ===== Quick actions ===== */}
        <section className="mt-6">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-3">
            {QUICK_ACTIONS.map(({ to, label, icon: Icon, accent }) => (
              <Link
                key={label}
                to={to}
                className={cx(
                  "group flex flex-col items-center gap-2 rounded-card border px-2 py-3.5 text-center transition-all hover:-translate-y-0.5 hover:shadow-pop sm:py-4",
                  accent ? "border-gw-navy/20 bg-gw-navy text-gw-cream" : "border-gw-border bg-gw-surface text-gw-navy hover:border-gw-sand"
                )}
              >
                <span className={cx(
                  "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                  accent ? "bg-gw-cream/15 text-gw-cream" : "bg-gw-sand/50 text-gw-navy group-hover:bg-gw-sand"
                )}>
                  <Icon size={20} />
                </span>
                <span className="text-[11px] font-bold leading-tight sm:text-xs">{label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ===== Compact promo strip ===== */}
        <section className="mt-6 overflow-hidden rounded-2xl bg-gw-navy">
          <div className="flex flex-col items-center justify-between gap-4 px-5 py-5 sm:flex-row sm:px-8">
            <div className="flex shrink-0 items-center gap-3">
              <PromoArt kind="workers" className="hidden h-16 w-16 sm:block" />
              <div>
                <p className="text-base font-extrabold text-gw-cream sm:text-lg">Trusted neighbourhood workers</p>
                <p className="text-xs text-gw-cream/70 sm:text-sm">ID-verified locals · zero commission · pay directly</p>
              </div>
              <Link to="/categories"><Button size="sm" className="bg-gw-cream text-gw-navy hover:bg-white">Explore</Button></Link>
            </div>
          </div>
        </section>

        {/* ===== Categories ===== */}
        <section className="mt-8">
          <SectionHead title="Explore categories" subtitle={`${activeCategories.length} everyday services`} to="/categories" />
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-3">
            {activeCategories.map((c) => (
              <Link
                key={c.id}
                to={`/discover?category=${c.id}`}
                className="group flex flex-col items-center gap-2 rounded-card border border-gw-border bg-gw-surface px-1.5 py-3 text-center shadow-card transition-all hover:-translate-y-0.5 hover:border-gw-sand hover:shadow-pop sm:py-4"
              >
                <CategoryArt category={c} size="md" className="transition-transform group-hover:scale-110" />
                <span className="text-[11px] font-bold leading-tight text-gw-navy sm:text-xs">{SHORT_NAMES[c.id] || c.name}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ===== Top-rated near you (horizontal) ===== */}
        <section className="mt-8">
          <SectionHead title="Top-rated near you" subtitle={`In and around ${custLoc ? shortAddress(activeAddress) : locality?.name || "your area"}`} to="/discover" />
          <div className="mt-4">
            <HScroll>
              {topRated.map((w) => (
                <div key={w.id} className="w-64 shrink-0 sm:w-72">
                  <WorkerCard worker={w} />
                </div>
              ))}
            </HScroll>
          </div>
        </section>

        {/* ===== Illustrated promo banners ===== */}
        <section className="mt-8">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {PROMO_BANNERS.map((b) => (
              <Link
                key={b.title}
                to={b.to}
                className={cx("group flex items-center gap-3 rounded-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-pop", b.tone)}
              >
                <PromoArt kind={b.kind} className="h-16 w-16 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold">{b.title}</p>
                  <p className={cx("mt-0.5 truncate text-xs", b.tone.includes("navy") && !b.tone.includes("cream") ? "text-gw-cream/70" : "opacity-70")}>{b.sub}</p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold">
                    Explore <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ===== Popular services (horizontal) ===== */}
        <section className="mt-8">
          <SectionHead title="Popular services" subtitle="Starting prices from local pros" to="/discover" />
          <div className="mt-4">
            <HScroll>
              {activeCategories.slice(0, 10).map((c) => {
                const rate = minRateFor(c.id);
                const count = workers.filter((w) => w.categories.includes(c.id)).length;
                return (
                  <Link
                    key={c.id}
                    to={`/discover?category=${c.id}`}
                    className="group w-44 shrink-0 rounded-card border border-gw-border bg-gw-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop"
                  >
                    <CategoryArt category={c} size="md" />
                    <h3 className="mt-2.5 text-sm font-bold text-gw-navy">{SHORT_NAMES[c.id] || c.name}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-gw-navy">{rate ? `from ₹${rate}` : "—"}</p>
                    <p className="mt-1 text-[11px] text-gw-muted">{count} pro{count === 1 ? "" : "s"} nearby</p>
                  </Link>
                );
              })}
            </HScroll>
          </div>
        </section>

        {/* ===== Recommended + personal ===== */}
        <section className="mt-8">
          <SectionHead title="Recommended for you" subtitle="Favourites and top-rated picks" to="/discover" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((w) => <WorkerCard key={w.id} worker={w} />)}
          </div>
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-3">
          <Card>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-gw-navy"><Clock size={16} className="text-gw-sage" /> Recently booked</h3>
              <Link to="/customer/bookings" className="text-xs font-bold text-gw-navy">All</Link>
            </div>
            <div className="mt-3 space-y-2">
              {recentBookings.length === 0 && <p className="text-sm text-gw-muted">No bookings yet.</p>}
              {recentBookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 rounded-btn bg-gw-cream px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-gw-navy">{b.service}</div>
                    <div className="text-xs text-gw-muted">{b.date} · {getWorker(b.workerId)?.name}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone={b.status === "completed" ? "green" : b.status === "pending" ? "amber" : "blue"}>{b.status}</Badge>
                    {b.status === "completed" && b.workerId && (
                      <Link to={`/workers/${b.workerId}`} className="rounded-btn bg-gw-navy px-2 py-1 text-[11px] font-bold text-gw-cream hover:bg-gw-navy-dark">Rebook</Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-gw-navy"><CalendarDays size={16} className="text-gw-sage" /> Upcoming & subs</h3>
              <Link to="/customer/subscriptions" className="text-xs font-bold text-gw-navy">Subs</Link>
            </div>
            <div className="mt-3 space-y-2">
              {recentBookings.filter((b) => OPEN_STATUSES.includes(b.status)).length === 0 && activeSubs.length === 0 && (
                <p className="text-sm text-gw-muted">Nothing scheduled.</p>
              )}
              {recentBookings.filter((b) => OPEN_STATUSES.includes(b.status)).slice(0, 2).map((b) => (
                <div key={b.id} className="rounded-btn bg-gw-cream px-3 py-2">
                  <div className="text-sm font-bold text-gw-navy">{b.service}</div>
                  <div className="text-xs text-gw-muted">{b.date} · {b.timeSlot}</div>
                </div>
              ))}
              {activeSubs.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-btn bg-gw-mint px-3 py-2">
                  <div>
                    <div className="text-sm font-bold text-gw-navy">{s.service}</div>
                    <div className="text-xs text-gw-muted">Repeats {s.schedule}</div>
                  </div>
                  <Badge tone="green">active</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-gw-navy"><Heart size={16} className="text-gw-sage" /> Favourites</h3>
              <Link to="/customer/favourites" className="text-xs font-bold text-gw-navy">All</Link>
            </div>
            <div className="mt-3 space-y-2">
              {favourites.length === 0 && <p className="text-sm text-gw-muted">Save workers with the heart icon.</p>}
              {favourites.map(getWorker).filter(Boolean).slice(0, 3).map((w) => (
                <Link key={w.id} to={`/workers/${w.id}`} className="flex items-center gap-3 rounded-btn bg-gw-cream px-3 py-2 hover:bg-gw-sand/50">
                  <Avatar name={w.name} size={34} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-gw-navy">{w.name}</div>
                    <div className="flex items-center gap-1 text-xs text-gw-muted"><Stars value={w.rating} size={11} /> {w.rating.toFixed(1)} · {w.distanceKm.toFixed(1)} km</div>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </section>

        {/* ===== Emergency (slim) ===== */}
        <section className="mt-8 overflow-hidden rounded-2xl border border-gw-navy/15 bg-gw-navy">
          <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-center gap-3">
              <PromoArt kind="emergency" className="h-16 w-16 shrink-0 rounded-xl bg-gw-cream/10 p-1" />
              <div>
                <p className="text-sm font-extrabold text-gw-cream">Emergency? Get urgent help fast</p>
                <p className="text-xs text-gw-cream/70">Plumbing, electrical, AC & appliance repairs · for life-threatening emergencies call 112</p>
              </div>
            </div>
            <Link to="/emergency" className="shrink-0">
              <Button size="sm" className="bg-gw-cream text-gw-navy hover:bg-white">Get urgent help <ArrowRight size={15} /></Button>
            </Link>
          </div>
        </section>
      </div>

      <AddressModal open={addressOpen} onClose={() => setAddressOpen(false)} />
    </div>
  );
}
