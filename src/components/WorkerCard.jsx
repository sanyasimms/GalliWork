import React from "react";
import { Link } from "react-router";
import { MapPin, Star, Heart } from "lucide-react";
import { useApp } from "../store/AppContext";
import { getCategory } from "../data/categories";
import Badge from "./ui/Badge";
import Stars from "./ui/Stars";
import CategoryIcon from "./ui/CategoryIcon";

export default function WorkerCard({ worker, action }) {
  const { isFavourite, toggleFavourite } = useApp();
  const fav = isFavourite(worker.id);
  return (
    <div className="rounded-card border border-gw-border bg-gw-surface p-5 shadow-card transition-shadow hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-lg font-bold text-gw-primary">
            {worker.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
          </span>
          <div>
            <Link to={`/workers/${worker.id}`} className="text-base font-semibold text-gw-text hover:text-gw-primary">
              {worker.name}
            </Link>
            <div className="mt-0.5 flex items-center gap-1 text-sm text-gw-muted">
              <Star size={13} className="fill-gw-accent text-gw-accent" />
              {worker.rating.toFixed(1)} ({worker.reviewCount})
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={worker.availability === "online" ? "green" : worker.availability === "busy" ? "amber" : "gray"}>
            {worker.availability}
          </Badge>
          <button
            onClick={() => toggleFavourite(worker.id)}
            aria-label={fav ? "Remove from favourites" : "Save to favourites"}
            className="rounded-full p-1 text-gw-muted hover:bg-slate-100"
          >
            <Heart size={16} className={fav ? "fill-gw-accent text-gw-accent" : ""} />
          </button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {worker.categories.map((c) => {
          const cat = getCategory(c);
          return cat ? (
            <span key={c} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-xs text-gw-muted">
              <CategoryIcon icon={cat.icon} size={12} /> {cat.name}
            </span>
          ) : null;
        })}
      </div>
      <div className="mt-3 text-sm text-gw-muted">
        {worker.services.slice(0, 3).join(" · ")}
      </div>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className="font-semibold text-gw-text">
          ₹{worker.rate} <span className="font-normal text-gw-muted">{worker.rateUnit}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-gw-muted">
          <MapPin size={14} /> {worker.distanceKm.toFixed(1)} km
        </span>
      </div>
      <div className="mt-4">
        <Link to={`/workers/${worker.id}`} className="block rounded-btn bg-gw-primary px-3 py-2 text-center text-sm font-medium text-white hover:bg-gw-primary-dark">
          View profile
        </Link>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
