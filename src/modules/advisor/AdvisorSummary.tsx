"use client";

import "./advisor.css";

/* The top of the Advisor: how many findings are high, medium and low, and what the known ones add up to in a month. A finding whose impact is not known adds nothing and is said so. */
export function AdvisorSummary({ high, medium, low, impact, unknownImpact }: { high: number; medium: number; low: number; impact: string | null; unknownImpact: number }) {
  const total = high + medium + low;
  return (
    <section className="mx-adv-summary" aria-label="Advisor summary" data-testid="advisor-summary">
      <div className="mx-adv-stat" data-tone="high"><span className="mx-adv-num">{high}</span><span>High</span></div>
      <div className="mx-adv-stat" data-tone="medium"><span className="mx-adv-num">{medium}</span><span>Medium</span></div>
      <div className="mx-adv-stat" data-tone="low"><span className="mx-adv-num">{low}</span><span>Low</span></div>
      <div className="mx-adv-stat mx-adv-impact" data-tone="money">
        <span className="mx-adv-label">Estimated impact a month</span>
        <strong className="mx-adv-money">{total === 0 ? "—" : impact ?? "Not known"}</strong>
        {unknownImpact > 0 ? <span className="mx-adv-label">{unknownImpact} {unknownImpact === 1 ? "finding has" : "findings have"} no known amount yet</span> : null}
      </div>
    </section>
  );
}
