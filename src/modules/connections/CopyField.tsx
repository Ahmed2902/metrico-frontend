"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";

/** A read-only value with a Copy button. Used for webhook addresses a merchant pastes into another dashboard. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mx-bosta-field">
      <span className="mx-note">{label}</span>
      <div className="mx-row">
        <input className="mx-link-input" readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()} />
        <Button onClick={() => { void navigator.clipboard?.writeText(value).catch(() => undefined); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }} aria-label={`Copy ${label.toLowerCase()}`}>{copied ? "Copied" : "Copy"}</Button>
      </div>
    </div>
  );
}
