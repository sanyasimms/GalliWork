import React, { useState } from "react";
import { useApp } from "../../store/AppContext";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Textarea from "../../components/ui/Textarea";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../components/BookingBits";

const STATUS_TONE = { open: "red", resolved: "green", dismissed: "gray" };

export default function AdminReports() {
  const { reports, resolveReport, apiUser } = useApp();
  const [actionFor, setActionFor] = useState(null); // {report, status}
  const [note, setNote] = useState("");

  const sorted = [...reports].sort((a, b) => (b.time || "").localeCompare(a.time || ""));

  const confirm = () => {
    if (!actionFor) return;
    resolveReport(actionFor.report.id, actionFor.status, note.trim());
    setActionFor(null);
    setNote("");
  };

  // No backend for this admin surface yet — honest coming-soon for real admins.
  if (apiUser?.role === "admin") {
    return (
      <PageShell>
        <PageHeader title="Reports & complaints" />
        <Card className="mt-6 max-w-lg p-6">
          <h2 className="text-base font-semibold text-gw-text">Coming soon</h2>
          <p className="mt-2 text-sm text-gw-muted">This admin view is not connected to the backend yet.</p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader title="Reports & complaints" subtitle="Customer and worker complaints. Resolve or dismiss with a recorded note." />

      <div className="mt-6 space-y-3">
        {sorted.length === 0 ? (
          <EmptyState title="No reports" message="Suspected fraud, no-shows and inappropriate behaviour reports appear here." />
        ) : (
          sorted.map((r) => (
            <Card key={r.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gw-text">{r.targetName || r.targetId}</span>
                    <Badge tone="gray">{r.targetType}</Badge>
                    <Badge tone={STATUS_TONE[r.status || "open"]}>{r.status || "open"}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm text-gw-text">{r.reason}</p>
                  <p className="mt-1 text-xs text-gw-muted">
                    Reported by {r.reporter} ({r.reporterRole}) · {formatDateTime(r.time)} · {r.id}
                  </p>
                  {r.resolutionNote && (
                    <p className="mt-2 rounded-btn bg-slate-50 px-3 py-2 text-xs text-gw-muted">
                      Resolution: {r.resolutionNote}
                    </p>
                  )}
                </div>
                {(r.status || "open") === "open" && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setActionFor({ report: r, status: "resolved" })}>Resolve</Button>
                    <Button size="sm" variant="outline" onClick={() => setActionFor({ report: r, status: "dismissed" })}>Dismiss</Button>
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal
        open={!!actionFor}
        onClose={() => setActionFor(null)}
        title={actionFor?.status === "resolved" ? "Resolve report" : "Dismiss report"}
      >
        <Field label="Note" hint="Recorded in the moderation log.">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Contacted both parties; warning issued." />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setActionFor(null)}>Cancel</Button>
          <Button variant={actionFor?.status === "resolved" ? "primary" : "outline"} onClick={confirm}>
            {actionFor?.status === "resolved" ? "Mark resolved" : "Dismiss"}
          </Button>
        </div>
      </Modal>
    </PageShell>
  );
}
