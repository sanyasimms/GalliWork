import React from "react";
import { Inbox } from "lucide-react";

export default function EmptyState({ title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-gw-border bg-gw-surface p-10 text-center">
      <Inbox size={36} className="text-gw-muted" />
      <div>
        <h3 className="text-base font-semibold text-gw-text">{title}</h3>
        {message && <p className="mt-1 text-sm text-gw-muted">{message}</p>}
      </div>
      {action}
    </div>
  );
}
