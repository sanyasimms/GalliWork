import React, { useMemo, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { Menu, X, Wrench, MapPin, Search, Bell, ChevronDown, User, Briefcase } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { cx } from "../ui/cx";
import { PORTAL_HOME } from "../RequirePortal";
import AddressModal from "../address/AddressModal";
import { shortAddress } from "../../lib/geo";

const NAV = [
  { to: "/discover", label: "Discover" },
  { to: "/categories", label: "Categories" },
  { to: "/price-estimator", label: "Price Estimator" },
];

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const { notifications, currentUser, authUser, logout, role, markNotificationRead, markAllNotificationsRead, activeAddress } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [addressOpen, setAddressOpen] = useState(false);

  const userNotifications = useMemo(
    () => notifications.filter((n) => n.for === currentUser.id || n.for === role).slice(0, 6),
    [notifications, currentUser.id, role]
  );
  const unread = userNotifications.filter((n) => !n.read).length;

  const logoHome = authUser ? PORTAL_HOME[authUser.role] || "/" : "/";

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(search.trim() ? `/discover?q=${encodeURIComponent(search.trim())}` : "/discover");
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gw-border bg-gw-cream/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link to={logoHome} onClick={() => window.scrollTo({ top: 0 })} className="flex shrink-0 items-center gap-2 font-extrabold text-gw-navy">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gw-navy text-gw-cream">
            <Wrench size={19} />
          </span>
          <span className="hidden text-xl sm:inline">GalliWork</span>
        </Link>

        {/* Address selector */}
        <button
          onClick={() => setAddressOpen(true)}
          className="hidden items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-1.5 text-left transition-colors hover:border-gw-sage lg:flex"
          aria-label="Change service location"
        >
          <MapPin size={15} className="shrink-0 text-gw-sage" />
          <span className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gw-muted">
              {activeAddress?.label || "Location"}
            </span>
            <span className="block max-w-44 truncate text-sm font-semibold text-gw-navy">
              {activeAddress ? shortAddress(activeAddress) : "Set location"}
            </span>
          </span>
          <ChevronDown size={14} className="shrink-0 text-gw-muted" />
        </button>

        {/* Search entry */}
        <form onSubmit={submitSearch} className="hidden min-w-0 flex-1 md:block">
          <div className="flex items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2 focus-within:border-gw-navy focus-within:ring-2 focus-within:ring-gw-navy/10">
            <Search size={16} className="shrink-0 text-gw-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services or workers…"
              className="w-full bg-transparent text-sm text-gw-body placeholder:text-gw-muted focus:outline-none"
            />
          </div>
        </form>

        <nav className="ml-auto hidden items-center gap-1 xl:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cx("rounded-btn px-3 py-2 text-sm font-semibold transition-colors", isActive ? "bg-gw-sand/70 text-gw-navy" : "text-gw-body hover:bg-gw-sand/50")
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 xl:flex">
          <Link to="/customer/bookings" className="rounded-btn px-3 py-2 text-sm font-semibold text-gw-body hover:bg-gw-sand/50">
            My Bookings
          </Link>

          {/* Notifications */}
          <div className="relative">
            <button onClick={() => setBellOpen((v) => !v)} className="relative rounded-btn p-2 text-gw-body hover:bg-gw-sand/60" aria-label="Notifications">
              <Bell size={19} />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-danger px-1 text-[10px] font-bold text-white">{unread}</span>}
            </button>
            {bellOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setBellOpen(false)} />
                <div className="absolute right-0 z-20 mt-2 w-80 max-w-[90vw] rounded-card border border-gw-border bg-gw-surface shadow-pop">
                  <div className="flex items-center justify-between border-b border-gw-border px-4 py-3">
                    <span className="text-sm font-bold text-gw-navy">Notifications</span>
                    <button className="text-xs font-semibold text-gw-navy" onClick={() => markAllNotificationsRead(currentUser.id)}>Mark all read</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {userNotifications.length === 0 && <p className="px-4 py-6 text-center text-sm text-gw-muted">No notifications yet.</p>}
                    {userNotifications.map((n) => (
                      <button key={n.id} onClick={() => { markNotificationRead(n.id); setBellOpen(false); }} className={cx("block w-full border-b border-gw-border/60 px-4 py-3 text-left hover:bg-gw-cream", !n.read && "bg-gw-cream/70")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gw-navy">{n.title}</span>
                          <span className="shrink-0 text-[11px] text-gw-muted">{timeAgo(n.time)}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-gw-muted">{n.body}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Account menu */}
          <div className="relative">
            {authUser ? (
              <button onClick={() => setAccountOpen((v) => !v)} className="flex items-center gap-2 rounded-btn py-1 pl-1 pr-2 hover:bg-gw-sand/60" aria-label="Account menu">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gw-navy text-sm font-bold text-gw-cream">
                  {authUser.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </span>
                <ChevronDown size={15} className="text-gw-muted" />
              </button>
            ) : (
              <button onClick={() => setAccountOpen((v) => !v)} className="flex h-9 w-9 items-center justify-center rounded-full border border-gw-border bg-gw-surface text-gw-navy hover:bg-gw-sand/60" aria-label="Account menu">
                <User size={17} />
              </button>
            )}
            {accountOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setAccountOpen(false)} />
                <div className="absolute right-0 z-20 mt-2 w-60 rounded-card border border-gw-border bg-gw-surface py-2 shadow-pop">
                  {authUser ? (
                    <>
                      <div className="border-b border-gw-border px-4 py-2.5">
                        <div className="text-sm font-bold text-gw-navy">{authUser.name}</div>
                        <div className="text-xs text-gw-muted">{authUser.phone} · {authUser.role}</div>
                      </div>
                      {authUser.role === "customer" && (
                        <>
                          <Link to="/customer/profile" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><User size={15} /> Profile</Link>
                          <Link to="/customer/bookings" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> My bookings</Link>
                          <Link to="/customer/favourites" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Favourites</Link>
                          <Link to="/customer/subscriptions" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Subscriptions</Link>
                        </>
                      )}
                      {authUser.role === "worker" && (
                        <Link to="/partner" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Worker portal</Link>
                      )}
                      <button
                        onClick={() => { logout(); setAccountOpen(false); }}
                        className="block w-full border-t border-gw-border px-4 py-2.5 text-left text-sm font-medium text-gw-danger hover:bg-gw-cream"
                      >
                        Sign out
                      </button>
                    </>
                  ) : (
                    <div className="p-2">
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block rounded-btn px-4 py-2.5 text-center text-sm font-bold text-gw-navy hover:bg-gw-cream">Log in</Link>
                      <Link to="/signup" onClick={() => setAccountOpen(false)} className="mt-1 block rounded-btn bg-gw-navy px-4 py-2.5 text-center text-sm font-bold text-gw-cream hover:bg-gw-navy-dark">Create account</Link>
                      <p className="mt-2 px-2 text-center text-[11px] text-gw-muted">Customer or worker — phone + OTP</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <button className="ml-auto rounded-btn p-2 text-gw-body hover:bg-gw-sand/60 xl:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="border-t border-gw-border bg-gw-cream px-4 py-4 xl:hidden">
          <form onSubmit={submitSearch} className="mb-3">
            <div className="flex items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2.5">
              <Search size={16} className="text-gw-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search services or workers…" className="w-full bg-transparent text-sm focus:outline-none" />
            </div>
          </form>
          <button
            onClick={() => { setOpen(false); setAddressOpen(true); }}
            className="mb-3 flex w-full items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-2.5 text-left"
          >
            <MapPin size={15} className="shrink-0 text-gw-sage" />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-gw-muted">{activeAddress?.label || "Location"}</span>
              <span className="block truncate text-sm font-semibold text-gw-navy">{activeAddress ? shortAddress(activeAddress) : "Set location"}</span>
            </span>
            <ChevronDown size={14} className="shrink-0 text-gw-muted" />
          </button>
          <div className="grid grid-cols-2 gap-2">
            {[...NAV, { to: "/customer/bookings", label: "My Bookings" }, { to: "/emergency", label: "Emergency" }].map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-body">
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <AddressModal open={addressOpen} onClose={() => setAddressOpen(false)} />
    </header>
  );
}
