import { figure } from "@/shared/design-system";
import type { ReactNode } from "react";

/* Small structured pieces for the Tracking screens: labelled number tiles, a step-by-step journey and chips. They replace long lines of text. */

export type Stat = { label: string; value: ReactNode; tone?: "good" | "bad" | "warn" | "muted"; hint?: ReactNode; testid?: string };

/** Labelled number tiles. A tile's tone is a left accent, never the only way to read it: the label and value say it too. */
export function StatGrid({ items, label, testid }: { items: Stat[]; label: string; testid?: string }) {
  return (
    <ul className="mx-stat-grid" aria-label={label} data-testid={testid}>
      {items.map((s) => (
        <li key={s.label} className="mx-stat" data-tone={s.tone}>
          <span className="mx-stat-label">{s.label}</span>
          <strong className="mx-stat-value" data-testid={s.testid}>{figure(s.value)}</strong>
          {s.hint ? <span className="mx-stat-hint">{s.hint}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Where a shopper got to, as steps. A step reached reads "Yes" to a screen reader, not just a colour. */
export function Journey({ steps, label }: { steps: { label: string; done: boolean }[]; label: string }) {
  return (
    <ol className="mx-journey" aria-label={label}>
      {steps.map((s) => (
        <li key={s.label} data-done={s.done}>
          <span className="mx-journey-dot" aria-hidden="true">{s.done ? "✓" : ""}</span>
          <span className="mx-journey-label">{s.label}<span className="mx-visually-hidden">: {s.done ? "yes" : "no"}</span></span>
        </li>
      ))}
    </ol>
  );
}

export function Chips({ items, label }: { items: { label: string; value?: ReactNode; muted?: boolean }[]; label: string }) {
  return (
    <ul className="mx-chip-list" aria-label={label}>
      {items.map((c) => <li key={c.label} className="mx-chip" data-muted={c.muted}><span>{c.label}</span>{c.value !== undefined ? <> <strong>{figure(c.value)}</strong></> : null}</li>)}
    </ul>
  );
}
