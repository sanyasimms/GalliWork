import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import { Menu, X, Wrench, MapPin, Bell, ChevronDown, User, Briefcase, ShoppingCart } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { cx } from "../ui/cx";
import AddressModal from "../address/AddressModal";
import ServicesMenu from "../ServicesMenu";
import CartDrawer from "../cart/CartDrawer";

import { shortAddress } from "../../lib/geo";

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
  const { notifications, currentUser, authUser, apiUser, logout, role, markNotificationRead, markAllNotificationsRead, activeAddress, cartCount, catalogCategories, isApiCustomerSession, apiNotifications, apiUnreadNotifs, markApiNotifRead, markAllApiNotifsRead } = useApp();
  const [addressOpen, setAddressOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  // navUser unifies mock sessions (authUser) and real JWT sessions (apiUser)
  // so the header shows the correct state for every signed-in role.
  const navUser = authUser || (apiUser ? {
    id: apiUser.id,
    name: apiUser.full_name || apiUser.phone || "Account",
    phone: apiUser.phone || "",
    role: apiUser.role,
  } : null);
  // Cart + notifications are customer-only features.
  const isCustomer = navUser?.role === "customer";

  const userNotifications = useMemo(
    () => isApiCustomerSession ? apiNotifications.slice(0, 6) : notifications.filter((n) => n.for === currentUser.id || n.for === role).slice(0, 6),
    [notifications, currentUser.id, role, isApiCustomerSession, apiNotifications]
  );
  const unread = isApiCustomerSession ? apiUnreadNotifs : userNotifications.filter((n) => !n.read).length;

  // Role-aware logo target: workers → partner portal, admins → admin console,
  // customers and guests → public homepage (unchanged behaviour).
  const logoHome = navUser?.role === "worker" ? PORTAL_HOME.worker
    : navUser?.role === "admin" ? PORTAL_HOME.admin
    : "/";

  return (
    <header className="sticky top-0 z-40 border-b border-gw-border bg-gw-cream/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center gap-4 px-4 sm:px-6">
        {/* LEFT — logo + location */}
        <div className="flex min-w-0 items-center gap-4">
          <Link to={logoHome} onClick={() => window.scrollTo({ top: 0 })} className="flex shrink-0 items-center gap-2 font-extrabold text-gw-navy">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gw-navy text-gw-cream">
              <Wrench size={19} />
            </span>
            <span className="hidden text-xl sm:inline">GalliWork</span>
          </Link>

          {/* Address selector */}
          <button
            onClick={() => setAddressOpen(true)}
            className="hidden w-[260px] shrink-0 items-center gap-2 rounded-btn border border-gw-border bg-gw-surface px-3 py-1.5 text-left transition-colors hover:border-gw-sage lg:flex"
            aria-label="Change service location"
          >
            <MapPin size={15} className="shrink-0 text-gw-sage" />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-gw-muted">
                {activeAddress?.label || "Location"}
              </span>
              <span className="block truncate text-sm font-semibold text-gw-navy">
                {activeAddress ? shortAddress(activeAddress) : "Set location"}
              </span>
            </span>
            <ChevronDown size={14} className="shrink-0 text-gw-muted" />
          </button>
        </div>

        {/* RIGHT — guest CTAs / customer tools / account */}
        <div className="ml-auto hidden shrink-0 items-center gap-1 xl:flex">
          {!navUser && (
            <>
              <Link
                to="/partner/signup"
                className="mr-1 rounded-btn border border-gw-navy/25 px-3.5 py-2 text-sm font-bold text-gw-navy transition-colors hover:bg-gw-navy hover:text-gw-cream"
              >
                Become a Partner
              </Link>
              <Link
                to="/login"
                className="mr-2 rounded-btn bg-gw-navy px-4 py-2 text-sm font-bold text-gw-cream transition-colors hover:bg-gw-navy-dark"
              >
                Sign In
              </Link>
            </>
          )}
          <ServicesMenu onNavigate={() => setOpen(false)} />

          {/* Cart — customers only */}
          {isCustomer && (
          <button
            onClick={() => setCartOpen(true)}
            className="relative rounded-btn p-2 text-gw-navy hover:bg-gw-sand/60"
            aria-label="Open cart"
          >
            <ShoppingCart size={19} />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-navy px-1 text-[10px] font-bold text-gw-cream">
                {cartCount}
              </span>
            )}
          </button>
          )}

          {/* Notifications — customers only */}
          {isCustomer && (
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
                    <button className="text-xs font-semibold text-gw-navy" onClick={() => (isApiCustomerSession ? markAllApiNotifsRead() : markAllNotificationsRead(currentUser.id))}>Mark all read</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {userNotifications.length === 0 && <p className="px-4 py-6 text-center text-sm text-gw-muted">No notifications yet.</p>}
                    {userNotifications.map((n) => (
                      <button key={n.id} onClick={() => { (isApiCustomerSession ? markApiNotifRead(n.id) : markNotificationRead(n.id)); setBellOpen(false); }} className={cx("block w-full border-b border-gw-border/60 px-4 py-3 text-left hover:bg-gw-cream", !n.read && "bg-gw-cream/70")}>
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
          )}

          {/* Account menu — signed-in users only (guests get Sign In + Partner) */}
          {navUser && (
          <div className="relative">
            <button onClick={() => setAccountOpen((v) => !v)} className="flex items-center gap-2 rounded-btn py-1 pl-1 pr-2 hover:bg-gw-sand/60" aria-label="Account menu">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gw-navy text-sm font-bold text-gw-cream">
                {navUser.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
              </span>
              <ChevronDown size={15} className="text-gw-muted" />
            </button>
            {accountOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setAccountOpen(false)} />
                <div className="absolute right-0 z-20 mt-2 w-60 rounded-card border border-gw-border bg-gw-surface py-2 shadow-pop">
                  <>
                      <div className="border-b border-gw-border px-4 py-2.5">
                        <div className="text-sm font-bold text-gw-navy">{navUser.name}</div>
                        <div className="text-xs text-gw-muted">{navUser.phone} · {navUser.role}</div>
                      </div>
                      {navUser.role === "customer" && (
                        <>
                          <Link to="/customer/profile" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><User size={15} /> Profile</Link>
                          <Link to="/customer/bookings" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> My bookings</Link>
                          <Link to="/customer/favourites" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Favourites</Link>
                          <Link to="/customer/subscriptions" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Subscriptions</Link>
                        </>
                      )}
                      {navUser.role === "worker" && (
                        <Link to="/partner" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Worker portal</Link>
                      )}
                      {navUser.role === "admin" && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gw-body hover:bg-gw-cream"><Briefcase size={15} /> Admin console</Link>
                      )}
                      <button
                        onClick={() => { logout(); setAccountOpen(false); }}
                        className="block w-full border-t border-gw-border px-4 py-2.5 text-left text-sm font-medium text-gw-danger hover:bg-gw-cream"
                      >
                        Sign out
                      </button>
                  </>
                </div>
              </>
            )}
          </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1 xl:hidden">
          {isCustomer && (
            <button onClick={() => setCartOpen(true)} className="relative rounded-btn p-2 text-gw-navy hover:bg-gw-sand/60" aria-label="Open cart">
              <ShoppingCart size={20} />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-navy px-1 text-[10px] font-bold text-gw-cream">
                  {cartCount}
                </span>
              )}
            </button>
          )}
          <button className="rounded-btn p-2 text-gw-body hover:bg-gw-sand/60" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="border-t border-gw-border bg-gw-cream px-4 py-4 xl:hidden">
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
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gw-muted">Services</p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Link to="/discover" onClick={() => setOpen(false)} className="rounded-btn bg-gw-navy px-3 py-2.5 text-center text-sm font-semibold text-gw-cream">
              All workers
            </Link>
            {catalogCategories.filter((c) => c.active !== false).map((c) => (
              <Link key={c.id} to={`/discover?category=${c.id}`} onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
                {c.name}
              </Link>
            ))}
            <Link to="/customer/bookings" onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
              My Bookings
            </Link>
            <Link to="/emergency" onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
              Emergency
            </Link>
            <Link to="/partner/signup" onClick={() => setOpen(false)} className="rounded-btn bg-gw-navy px-3 py-2.5 text-center text-sm font-semibold text-gw-cream">
              Become a Partner
            </Link>
            {!navUser && (
              <Link to="/login" onClick={() => setOpen(false)} className="rounded-btn border border-gw-navy/25 px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
                Sign In
              </Link>
            )}
            {navUser?.role === "worker" && (
              <Link to="/partner" onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
                Worker portal
              </Link>
            )}
            {navUser?.role === "admin" && (
              <Link to="/admin" onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
                Admin console
              </Link>
            )}
            {navUser?.role === "customer" && (
              <Link to="/customer/profile" onClick={() => setOpen(false)} className="rounded-btn bg-gw-surface px-3 py-2.5 text-center text-sm font-semibold text-gw-navy">
                My account
              </Link>
            )}
          </div>
        </div>
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <AddressModal open={addressOpen} onClose={() => setAddressOpen(false)} />
    </header>
  );
}
