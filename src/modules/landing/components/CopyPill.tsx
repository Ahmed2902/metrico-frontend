"use client";

import { useState } from "react";

/** A monospace pill holding a value, with a copy button. */
export function CopyPill({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="lp-copypill">
      <code aria-label={label}>{value}</code>
      <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => { void navigator.clipboard?.writeText(value).catch(() => undefined); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}
