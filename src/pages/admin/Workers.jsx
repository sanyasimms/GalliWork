import React, { useMemo, useState } from "react";
import { ShieldCheck, ShieldX } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getCategory } from "../../data/categories";
import PageShell from "../../components/layout/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Textarea from "../../components/ui/Textarea";
import EmptyState from "../../components/ui/EmptyState";
import Avatar from "../../components/ui/Avatar";

export default function AdminWorkers() {
  const { workers, verifyWorker, updateWorker, logModeration, accountState, setAccountStatus } = useApp();
  const [tab, setTab] = useState("pending");
  const [rejectFor, setRejectFor] = useState(null);
  const [reason, setReason] = useState("");

  const pending = workers.filter((w) => !w.identityVerified && !w.verificationRejection);
  const verified = workers.filter((w) => w.identityVerified);
  const rejected = workers.filter((w) => w.verificationRejection);
  const visible = tab === "pending" ? pending : tab === "verified" ? verified : rejected;

  const approve = (w) => {
    verifyWorker(w.id, true);
    updateWorker(w.id, { verificationRejection: null });
    logModeration({ actor: "admin", action: "verify-approved", targetId: w.id, targetName: w.name });
  };

  const reject = () => {
    if (!rejectFor) return;
    updateWorker(rejectFor.id, { verificationRejection: reason.trim() || "Documents unclear or expired." });
    logModeration({ actor: "admin", action: "verify-rejected", targetId: rejectFor.id, targetName: rejectFor.name, detail: reason });
    setRejectFor(null);
    setReason("");
  };

  return (
    <PageShell>
      <PageHeader
        title="Worker verification"
        subtitle="Review identity submissions. Raw document numbers are never exposed — only verification status."
      />
      <div className="mt-5">
        <Tabs
          items={[
            { key: "pending", label: `Pending (${pending.length})` },
            { key: "verified", label: `Verified (${verified.length})` },
            { key: "rejected", label: `Rejected (${rejected.length})` },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      <div className="mt-4 space-y-4">
        {visible.length === 0 ? (
          <EmptyState title="Nothing here" message="No workers in this state right now." />
        ) : (
          visible.map((w) => (
            <Card key={w.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={w.name} size={48} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gw-text">{w.name}</span>
                      {w.identityVerified ? <Badge tone="green"><ShieldCheck size={12} /> Verified</Badge> : <Badge tone="amber">Pending</Badge>}
                      {accountState(w.id) === "suspended" && <Badge tone="red">suspended</Badge>}
                    </div>
                    <div className="mt-0.5 text-sm text-gw-muted">
                      {w.phone} · {w.location} · joined {w.joined}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {w.categories.map((c) => {
                        const cat = getCategory(c);
                        return cat ? <Badge key={c} tone="primary">{cat.name}</Badge> : null;
                      })}
                    </div>
                  </div>
                </div>
                {tab === "pending" && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => approve(w)}>Approve</Button>
                    <Button size="sm" variant="danger" onClick={() => setRejectFor(w)}>
                      <ShieldX size={14} /> Reject
                    </Button>
                  </div>
                )}
                {tab !== "pending" && accountState(w.id) === "active" ? (
                  <Button size="sm" variant="outline" onClick={() => setAccountStatus(w.id, "suspended")}>Suspend account</Button>
                ) : tab !== "pending" && accountState(w.id) === "suspended" ? (
                  <Button size="sm" onClick={() => setAccountStatus(w.id, "active")}>Restore account</Button>
                ) : null}
              </div>

              <div className="mt-4 grid gap-3 rounded-btn bg-slate-50 p-4 text-sm sm:grid-cols-3">
                <div><span className="text-gw-muted">Services:</span> <span className="text-gw-text">{w.services.join(", ")}</span></div>
                <div><span className="text-gw-muted">Rate:</span> <span className="text-gw-text">₹{w.rate} {w.rateUnit}</span></div>
                <div><span className="text-gw-muted">Area:</span> <span className="text-gw-text">{w.hours.start}–{w.hours.end}, {w.radiusKm} km</span></div>
              </div>
              <p className="mt-3 text-sm text-gw-muted">{w.about}</p>

              {w.verificationRejection && (
                <div className="mt-3 rounded-btn bg-red-50 p-3 text-sm text-red-700">
                  Rejection reason: {w.verificationRejection}
                </div>
              )}
              <div className="mt-3 text-xs text-gw-muted">
                {w.identityProof ? (
                  <>
                    Identity proof: <span className="font-medium text-gw-text">{w.identityProof.type} · {w.identityProof.maskedNumber}</span>
                    {w.identityProof.photoName && <> · photo: {w.identityProof.photoName}</>}
                    {w.identityProof.submittedAt && <> · submitted {new Date(w.identityProof.submittedAt).toLocaleDateString()}</>}
                    <span className="block mt-0.5">Raw document numbers are never exposed — only the masked reference.</span>
                  </>
                ) : (
                  <>Identity proof: <span className="font-medium text-gw-danger">not submitted</span> — worker signed up before ID verification was added, or skipped it.</>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal open={!!rejectFor} onClose={() => setRejectFor(null)} title={`Reject verification — ${rejectFor?.name || ""}`}>
        <Field label="Rejection reason" required hint="Shown to the worker so they can resubmit.">
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. ID document expired / photo unreadable" />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRejectFor(null)}>Cancel</Button>
          <Button variant="danger" onClick={reject}>Reject verification</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
