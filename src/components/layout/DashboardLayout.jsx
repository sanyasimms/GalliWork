import React, { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import {
  LayoutDashboard, CalendarDays, Heart, RefreshCw, MapPin, User,
  Wrench, Briefcase, Clock, Navigation, Inbox, PlayCircle, Wallet,
  Users, ShieldCheck, FolderTree, ClipboardList, MessageSquareWarning,
  BarChart3, Bell, LogOut, Menu, X, ChevronDown,
} from "lucide-react";
import { useApp } from "../../store/AppContext";
import RoleSwitcher from "./RoleSwitcher";
import { cx } from "../ui/cx";

const NAV = {
  customer: [
    { to: "/customer", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/customer/bookings", label: "Bookings", icon: CalendarDays },
    { to: "/customer/favourites", label: "Favourites", icon: Heart },
    { to: "/customer/subscriptions", label: "Subscriptions", icon: RefreshCw },
    { to: "/customer/locations", label: "My Locations", icon: MapPin },
    { to: "/customer/profile", label: "Profile", icon: User },
  ],
  worker: [
    { to: "/worker", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/worker/profile", label: "Profile", icon: User },
    { to: "/worker/services", label: "Services & Rates", icon: Wrench },
    { to: "/worker/availability", label: "Availability", icon: Clock },
    { to: "/worker/pin", label: "Pin My Spot", icon: Navigation },
    { to: "/worker/requests", label: "Booking Requests", icon: Inbox },
    { to: "/worker/jobs", label: "My Jobs", icon: PlayCircle },
    { to: "/worker/earnings", label: "Earnings", icon: Wallet },
    { to: "/worker/subscriptions", label: "Subscriptions", icon: RefreshCw },
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/users", label: "Customers", icon: Users },
    { to: "/admin/workers", label: "Workers & Verification", icon: ShieldCheck },
    { to: "/admin/categories", label: "Categories", icon: FolderTree },
    { to: "/admin/bookings", label: "Bookings", icon: ClipboardList },
    { to: "/admin/reviews", label: "Reviews", icon: MessageSquareWarning },
    { to: "/admin/reports", label: "Reports", icon: Briefcase },
    { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  ],
};

const TITLES = {
  customer: "Customer dashboard",
  worker: "Worker dashboard",
  admin: "Admin dashboard",
};

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function DashboardLayout({ role }) {
  const { currentUser, notifications, markNotificationRead, markAllNotificationsRead, setRole } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const location = useLocation();

  const items = NAV[role] || [];
  const userNotifications = useMemo(
    () => notifications.filter((n) => n.for === currentUser.id).sort((a, b) => new Date(b.time) - new Date(a.time)),
    [notifications, currentUser.id]
  );
  const unread = userNotifications.filter((n) => !n.read).length;

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to={`/${role}`} className="flex h-16 items-center gap-2 border-b border-white/10 px-5 font-bold text-white">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
          <Briefcase size={16} />
        </span>
        GalliWork
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cx(
                "flex items-center gap-3 rounded-btn px-3 py-2.5 text-sm font-medium transition-colors",
                isActive ? "bg-white/15 text-white" : "text-teal-100/80 hover:bg-white/10 hover:text-white"
              )
            }
          >
            <item.icon size={17} />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-btn px-3 py-2 text-sm font-medium text-teal-100/80 hover:bg-white/10 hover:text-white"
        >
          <LogOut size={17} /> Back to website
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gw-bg">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-gw-primary-dark lg:block">
        {sidebar}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-gw-primary-dark">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-gw-border bg-gw-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button className="rounded-btn p-2 text-gw-muted hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <div>
              <div className="text-sm font-semibold text-gw-text">{TITLES[role]}</div>
              <div className="text-xs text-gw-muted">{currentUser.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <RoleSwitcher className="hidden sm:inline-flex" />
            <div className="relative">
              <button
                onClick={() => setBellOpen((v) => !v)}
                className="relative rounded-btn p-2 text-gw-muted hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell size={19} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gw-danger px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
              {bellOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setBellOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-80 max-w-[90vw] rounded-card border border-gw-border bg-gw-surface shadow-pop">
                    <div className="flex items-center justify-between border-b border-gw-border px-4 py-3">
                      <span className="text-sm font-semibold text-gw-text">Notifications</span>
                      <button className="text-xs font-medium text-gw-primary" onClick={() => markAllNotificationsRead(currentUser.id)}>
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {userNotifications.length === 0 && (
                        <p className="px-4 py-6 text-center text-sm text-gw-muted">No notifications yet.</p>
                      )}
                      {userNotifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => { markNotificationRead(n.id); setBellOpen(false); }}
                          className={cx("block w-full border-b border-gw-border/60 px-4 py-3 text-left hover:bg-slate-50", !n.read && "bg-teal-50/60")}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-gw-text">{n.title}</span>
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
            <button
              onClick={() => { setRole("customer"); window.location.href = "/"; }}
              className="hidden items-center gap-1 rounded-btn border border-gw-border px-3 py-1.5 text-xs font-medium text-gw-muted hover:text-gw-text sm:inline-flex"
              title="Sign out (demo)"
            >
              <ChevronDown size={13} /> Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
