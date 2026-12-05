"use client";

import type { ReactNode } from "react";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mx-field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function FormErrors({ errors }: { errors: string[] }) {
  return errors.length ? <ul role="alert" className="mx-form-errors">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : null;
}

/** "Applies from … ; past reports keep old values" shown under every dated form. */
export function EffectiveNote({ text }: { text: string }) {
  return <p className="mx-note mx-effective-note" data-testid="effective-note">{text}</p>;
}
