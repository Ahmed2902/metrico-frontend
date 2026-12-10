"use client";

import { Badge } from "@/shared/design-system";
import type { BreakEvenView } from "../ads-detail.model";

const TONE = { above: "success", below: "danger", never: "danger", unknown: "neutral" } as const;

/* Metrico's own ROAS (on product revenue) is the headline; the platform's ROAS sits beside it. Advice only. */
export function BreakEvenCard({ view }: { view: BreakEvenView | null }) {
  if (!view) return null;
  return (
    <section className="mx-breakeven" aria-label="Break-even" data-testid="break-even" data-verdict={view.verdict}>
      <h3 className="mx-section-title">Does it pay for itself?</h3>
      <p><Badge tone={TONE[view.verdict]}>{view.verdict === "above" ? "Above break-even" : view.verdict === "below" ? "Below break-even" : view.verdict === "never" ? "Cannot break even" : "Not known yet"}</Badge> <span data-testid="break-even-verdict">{view.verdictText}</span></p>
      <dl className="mx-kv-grid">
        <div><dt>Metrico ROAS</dt><dd data-testid="break-even-metrico">{view.metrico.known ? <strong>{view.metrico.text}</strong> : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}{view.metrico.orders !== null ? <small className="mx-note"> · {view.metrico.orders} orders</small> : null}</dd></div>
        <div><dt>Platform ROAS</dt><dd data-testid="break-even-platform">{view.platform.known ? view.platform.text : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</dd></div>
        <div><dt>Break-even ROAS</dt><dd data-testid="break-even-roas">{view.breakEvenRoas.known ? view.breakEvenRoas.text : <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</dd></div>
      </dl>
      {view.gapWarning ? <p className="mx-note" role="note" data-testid="break-even-gap">{view.gapWarning}</p> : null}
      {view.returnedText ? <p className="mx-note" data-testid="break-even-returned">{view.returnedText}</p> : null}
      {view.movingText ? <p className="mx-note" data-testid="break-even-moving">{view.movingText}</p> : null}
      {view.coverageText ? <p className="mx-note" data-testid="break-even-coverage">{view.coverageText}</p> : null}
      {view.missing.length ? <ul className="mx-plain" aria-label="What is needed first" data-testid="break-even-missing">{view.missing.map((m) => <li key={m}><Badge tone="info">Needed first</Badge> {m}</li>)}</ul> : null}
      {view.note ? <p className="mx-note">{view.note}</p> : null}
      <p className="mx-note">Metrico&apos;s ROAS counts Shopify product revenue; the platform&apos;s counts what the platform says it drove. They are shown side by side, never mixed.</p>
    </section>
  );
}
