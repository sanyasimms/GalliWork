import React, { useState } from "react";
import { Link } from "react-router";
import { MapPin, Star, Heart, BadgeCheck, ShoppingCart, Check } from "lucide-react";
import { useApp } from "../store/AppContext";
import { getCategory } from "../data/categories";
import { workerServiceIdFor } from "../lib/workers";
import Badge from "./ui/Badge";
import Stars from "./ui/Stars";
import CategoryIcon from "./ui/CategoryIcon";
import AvatarArt from "./illustrations/AvatarArt";
import { cx } from "./ui/cx";
import { BookingModal } from "../pages/public/WorkerProfile";

export default function WorkerCard({ worker, action, distanceKm }) {
  const { isFavourite, toggleFavourite, cart, addToCart } = useApp();
  const [bookOpen, setBookOpen] = useState(false);
  const fav = isFavourite(worker.id);
  const primaryService = worker.services[0];
  const inCart = cart.some((x) => x.workerId === worker.id && x.service === primaryService);
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-card border border-gw-border bg-gw-surface shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop">
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AvatarArt seed={worker.id} size={54} className="mt-0.5 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <Link
                to={`/workers/${worker.id}`}
                className="line-clamp-2 min-w-0 flex-1 text-base font-bold leading-snug text-gw-navy hover:text-gw-primary-dark"
              >
                {worker.name}
              </Link>
              {worker.identityVerified && (
                <BadgeCheck size={16} className="mt-1 shrink-0 text-gw-navy" aria-label="ID verified" />
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-sm text-gw-muted">
              <Star size={13} className="fill-gw-accent text-gw-accent" />
              {worker.rating.toFixed(1)} ({worker.reviewCount} reviews)
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Badge tone="sage">
            <span className={cx("h-1.5 w-1.5 rounded-full", worker.availability === "online" ? "bg-gw-success" : worker.availability === "busy" ? "bg-gw-accent" : "bg-slate-400")} />
            {worker.availability === "online" ? "Online" : worker.availability === "busy" ? "Busy" : "Offline"}
          </Badge>
          <button
            onClick={() => toggleFavourite(worker.id)}
            aria-label={fav ? "Remove from favourites" : "Save to favourites"}
            className={cx("rounded-full p-1.5 transition-colors", fav ? "bg-gw-rose text-gw-danger" : "text-gw-muted hover:bg-slate-100")}
          >
            <Heart size={17} className={fav ? "fill-gw-danger" : ""} />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 px-5 pt-3">
        {worker.categories.map((c) => {
          const cat = getCategory(c);
          return cat ? (
            <span key={c} className="inline-flex items-center gap-1 rounded-full bg-gw-bg px-2 py-0.5 text-xs font-medium text-gw-muted">
              <CategoryIcon icon={cat.icon} size={12} /> {cat.name}
            </span>
          ) : null;
        })}
      </div>
      <div className="line-clamp-2 min-h-10 px-5 pt-3 text-sm text-gw-muted">
        {worker.services.slice(0, 3).join(" · ")}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-gw-border/70 px-5 pb-3 pt-3">
        <div>
          <span className="text-lg font-bold text-gw-navy">₹{worker.rate}</span>
          <span className="ml-1 text-xs text-gw-muted">{worker.rateUnit}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-sm text-gw-muted">
          <MapPin size={14} className="text-gw-primary" /> {(distanceKm ?? worker.distanceKm) != null ? `${(distanceKm ?? worker.distanceKm).toFixed(1)} km` : ""}
        </span>
      </div>
      <div className="px-5 pb-5">
        <div className="flex gap-2">
          <Link
            to={`/workers/${worker.id}`}
            className="flex-1 rounded-btn border border-gw-navy bg-gw-surface px-3 py-2.5 text-center text-sm font-bold text-gw-navy transition-colors hover:bg-gw-sand/50"
          >
            View profile
          </Link>
          <button
            onClick={() => setBookOpen(true)}
            className="flex-1 rounded-btn bg-gw-primary px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-gw-primary-dark"
          >
            Book now
          </button>
          <button
            onClick={() => addToCart({ workerId: worker.id, service: primaryService, categoryId: worker.categories[0], workerServiceId: workerServiceIdFor(worker, primaryService) })}
            title={inCart ? "Already in cart — tap to add another" : "Add to cart"}
            aria-label="Add to cart"
            className={cx(
              "rounded-btn border px-3 py-2.5 transition-colors",
              inCart ? "border-gw-navy bg-gw-navy text-gw-cream" : "border-gw-navy text-gw-navy hover:bg-gw-navy hover:text-gw-cream"
            )}
          >
            {inCart ? <Check size={16} /> : <ShoppingCart size={16} />}
          </button>
        </div>
        {action && <div className="mt-2">{action}</div>}
      </div>
      <BookingModal worker={worker} open={bookOpen} onClose={() => setBookOpen(false)} />
    </div>
  );
}
