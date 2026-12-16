import React from "react";
import { ShieldCheck, Upload } from "lucide-react";
import Field from "./ui/Field";
import Input from "./ui/Input";
import Select from "./ui/Select";

export const ID_TYPES = ["Aadhaar", "PAN", "Driving Licence", "Voter ID", "Passport"];

const NUMBER_HINT = {
  Aadhaar: "12-digit Aadhaar number",
  PAN: "10-character PAN (e.g. ABCDE1234F)",
  "Driving Licence": "Licence number",
  "Voter ID": "EPIC number",
  Passport: "Passport number",
};

/** Keep only the last 4 characters — raw ID numbers are never stored. */
export function maskIdNumber(number) {
  const digits = String(number || "").replace(/\s/g, "");
  if (digits.length <= 4) return digits ? `•••• ${digits}` : "";
  return `•••• •••• ${digits.slice(-4)}`;
}

/**
 * Identity-proof fields shared by worker signup and the worker portal.
 * `value` = { type, number, photoName }; `onChange` receives the full object.
 * Document photos are name/size metadata only in this demo — no file is uploaded.
 */
export default function IdentityProofForm({ value, onChange, error }) {
  const set = (k, v) => onChange({ ...value, [k]: v });

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ID type" required>
          <Select value={value.type} onChange={(e) => set("type", e.target.value)}>
            {ID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="ID number" required hint={NUMBER_HINT[value.type] || "Document number"}>
          <Input
            value={value.number}
            onChange={(e) => set("number", e.target.value)}
            placeholder={NUMBER_HINT[value.type]}
            autoComplete="off"
          />
        </Field>
      </div>

      <Field label="Document photo (optional)" hint="Stored privately — only your verification status is ever shown publicly.">
        <label className="flex cursor-pointer items-center gap-3 rounded-btn border border-dashed border-gw-border bg-gw-bg px-3 py-2.5 text-sm text-gw-muted transition-colors hover:border-gw-navy">
          <Upload size={15} className="shrink-0 text-gw-navy" />
          <span className="min-w-0 flex-1 truncate">
            {value.photoName || "Tap to attach a photo of the document"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => set("photoName", e.target.files?.[0]?.name || "")}
          />
        </label>
      </Field>

      {error && <p className="text-xs font-medium text-gw-danger">{error}</p>}

      <p className="flex items-start gap-2 rounded-btn bg-gw-mint px-3 py-2.5 text-xs text-gw-body">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-gw-sage" />
        Your ID number is masked before storage (e.g. •••• •••• 1234). Admin reviews it privately —
        customers only ever see a verified badge.
      </p>
    </div>
  );
}
