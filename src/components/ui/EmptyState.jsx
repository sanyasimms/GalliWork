import React from "react";
import EmptyArt, { KEYWORDS } from "../illustrations/EmptyArt";

function inferArt(title = "", message = "") {
  const text = `${title} ${message}`;
  for (const [re, kind] of KEYWORDS) if (re.test(text)) return kind;
  return "generic";
}

export default function EmptyState({ title, message, action, art }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-gw-border bg-gw-surface p-10 text-center">
      <EmptyArt kind={art || inferArt(title, message)} />
      <div>
        <h3 className="text-base font-semibold text-gw-text">{title}</h3>
        {message && <p className="mt-1 text-sm text-gw-muted">{message}</p>}
      </div>
      {action}
    </div>
  );
}
