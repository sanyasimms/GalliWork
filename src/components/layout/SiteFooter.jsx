import React from "react";
import { Link } from "react-router";
import { Wrench } from "lucide-react";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-gw-border bg-gw-surface">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 font-bold text-gw-primary">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gw-primary text-white">
              <Wrench size={16} />
            </span>
            GalliWork
          </div>
          <p className="mt-3 text-sm text-gw-muted">
            Your neighbourhood. Your workers. Your convenience. A zero-commission
            marketplace for local services.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-gw-text">Discover</h4>
          <ul className="mt-3 space-y-2 text-sm text-gw-muted">
            <li><Link to="/discover" className="hover:text-gw-primary">Find workers</Link></li>
            <li><Link to="/categories" className="hover:text-gw-primary">All categories</Link></li>
            <li><Link to="/price-estimator" className="hover:text-gw-primary">Price estimator</Link></li>
            <li><Link to="/emergency" className="hover:text-gw-primary">Emergency services</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-gw-text">For workers</h4>
          <ul className="mt-3 space-y-2 text-sm text-gw-muted">
            <li><Link to="/worker" className="hover:text-gw-primary">Worker dashboard</Link></li>
            <li><Link to="/worker/services" className="hover:text-gw-primary">Manage services</Link></li>
            <li><Link to="/worker/earnings" className="hover:text-gw-primary">Earnings</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-gw-text">Payments</h4>
          <p className="mt-3 text-sm text-gw-muted">
            GalliWork charges zero commission. Customers pay workers directly via
            UPI or cash; the platform only records payment status. GalliWork never
            holds customer funds.
          </p>
        </div>
      </div>
      <div className="border-t border-gw-border py-4 text-center text-xs text-gw-muted">
        © {new Date().getFullYear()} GalliWork · Demo frontend · Payments are settled directly between customer and worker.
      </div>
    </footer>
  );
}
