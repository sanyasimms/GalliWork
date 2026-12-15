// Temporary placeholder used while the route skeleton is being built.
// Each route will be replaced with its real page component in Phase 3.
export default function Stub() {
  return (
    <div className="min-h-screen bg-gw-bg p-6">
      <div className="mx-auto max-w-2xl rounded-card bg-gw-surface p-10 text-center shadow-card">
        <h1 className="text-2xl font-bold text-gw-text">GalliWork</h1>
        <p className="mt-2 text-gw-muted">
          This route is scaffolded in Phase 1. The full customer, worker and admin
          experiences land in Phase 3.
        </p>
      </div>
    </div>
  );
}
