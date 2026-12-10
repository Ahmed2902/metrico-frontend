"use client";

import type { ReactNode } from "react";
import "./source-card.css";

export type SourceStep = {
  id: string;
  title: string;
  /** Done steps say what was done; the others say nothing. */
  summary?: string | null;
  state: "done" | "current" | "later";
  body: ReactNode;
};

const STATE_WORD = { done: "Done", current: "Now", later: "Later" } as const;

/* A setup that happens in order. The step the merchant is on is open; the others are closed headings they can still open with the keyboard or a tap.
   Which step is current is decided by the caller from what is really connected, never from a click. */
export function SourceSteps({ label, steps }: { label: string; steps: SourceStep[] }) {
  return (
    <ol className="mx-steps" aria-label={label}>
      {steps.map((step, i) => (
        <li key={step.id} className="mx-step" data-step={step.id} data-state={step.state}>
          <details open={step.state === "current"}>
            <summary>
              <span className="mx-step-num" aria-hidden="true">{step.state === "done" ? "✓" : i + 1}</span>
              <span className="mx-step-title">{step.title}{step.state === "done" && step.summary ? <span className="mx-step-summary"> · {step.summary}</span> : null}</span>
              <span className="mx-step-state">{STATE_WORD[step.state]}</span>
            </summary>
            <div className="mx-step-body">{step.body}</div>
          </details>
        </li>
      ))}
    </ol>
  );
}
