import React from "react";
import { Link } from "react-router";
import { Wrench, MapPin, Phone, Mail } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { PORTAL_HOME } from "../RequirePortal";

const COLS = [
  {
    title: "GalliWork",
    links: [
      ["About us", "/"],
      ["Categories", "/categories"],
      ["Price Estimator", "/price-estimator"],
    ],
  },
  {
    title: "Customers",
    links: [
      ["Discover workers", "/discover"],
      ["My bookings", "/customer/bookings"],
      ["Subscriptions", "/customer/subscriptions"],
      ["Emergency help", "/emergency"],
    ],
  },
  {
    title: "Support",
    links: [
      ["Help centre", "/"],
      ["Report a problem", "/admin/reports"],
      ["Terms of service", "/"],
      ["Privacy policy", "/"],
    ],
  },
];

export default function SiteFooter() {
  const { authUser } = useApp();
  const logoHome = authUser ? PORTAL_HOME[authUser.role] || "/" : "/";
  return (
    <footer className="mt-16 bg-gw-navy text-gw-cream">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link to={logoHome} onClick={() => window.scrollTo({ top: 0 })} className="flex items-center gap-2 font-extrabold text-xl">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gw-cream text-gw-navy">
                <Wrench size={19} />
              </span>
              GalliWork
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-gw-sand">
              Your neighbourhood, taken care of. A zero-commission marketplace connecting residents with trusted local professionals.
            </p>
            <div className="mt-5 space-y-2 text-sm text-gw-sand">
              <div className="flex items-center gap-2"><MapPin size={15} /> Bengaluru & nearby localities</div>
              <div className="flex items-center gap-2"><Phone size={15} /> +91 90000 00000 (support)</div>
              <div className="flex items-center gap-2"><Mail size={15} /> care@galliwark.example</div>
            </div>
          </div>
          {COLS.map((col) => (
            <div key={col.title}>
              <h4 className="text-sm font-bold uppercase tracking-wider text-gw-sand">{col.title}</h4>
              <ul className="mt-4 space-y-2.5">
                {col.links.map(([label, to]) => (
                  <li key={label}><Link to={to} className="text-sm text-gw-cream/85 hover:text-white">{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-gw-sand sm:flex-row">
          <span>© {new Date().getFullYear()} GalliWork · Demo frontend · Payments settle directly between customer and worker.</span>
          <span>Zero commission · UPI & cash supported</span>
        </div>
      </div>
    </footer>
  );
}
