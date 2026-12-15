import React from "react";
import { Link } from "react-router";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import WorkerCard from "../../components/WorkerCard";

export default function Favourites() {
  const { favourites, getWorker } = useApp();
  const saved = favourites.map(getWorker).filter(Boolean);

  return (
    <PageShell>
      <PageHeader title="Favourite workers" subtitle="Workers you trust, saved for quick rebooking." />
      {saved.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No favourites yet"
            message="Tap the heart on any worker profile to save them here."
            action={<Link to="/discover" className="text-sm font-medium text-gw-primary">Discover workers →</Link>}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map((w) => <WorkerCard key={w.id} worker={w} />)}
        </div>
      )}
    </PageShell>
  );
}
