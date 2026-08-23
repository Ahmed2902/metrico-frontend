"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { trackLandingEvent } from "../analytics";
import { TrackedLink } from "./TrackedLink";

const outcomeCopy = {
  PAUSE: ["Inventory is the immediate constraint.", "Stop buying incremental demand until stock recovers."],
  REDUCE: ["Demand is outrunning the stock runway.", "Lower paid pressure before the campaign creates an avoidable gap."],
  HOLD: ["Performance and inventory are balanced.", "Keep the current plan while Northstar watches for a meaningful change."],
  SCALE: ["Inventory can support more demand.", "Increase pressure while coverage remains healthy."],
} as const;

type Outcome = keyof typeof outcomeCopy;

export function MerchantValue() {
  const [coverage, setCoverage] = useState(42);
  const [demand, setDemand] = useState(74);

  const outcome = useMemo<Outcome>(() => {
    if (coverage < 24) return "PAUSE";
    if (coverage < 48 && demand > 55) return "REDUCE";
    if (coverage > 72 && demand > 58) return "SCALE";
    return "HOLD";
  }, [coverage, demand]);

  const position = Math.max(4, Math.min(96, coverage * 0.68 + (100 - demand) * 0.32));
  const [title, copy] = outcomeCopy[outcome];

  const trackControl = (control: "coverage" | "demand", value: number) => {
    trackLandingEvent("forecast_interaction", { control, value, outcome });
  };

  return (
    <>
      <section className="decision-spectrum-section">
        <div className="container-landing landing-split-heading decision-spectrum-heading">
          <div>
            <p className="landing-kicker landing-kicker-green"><i /> One engine, four outcomes</p>
            <h2>The answer changes with the relationship between demand and stock.</h2>
          </div>
          <p>Move the operating inputs below. Northstar should not treat good campaign performance as an automatic green light; the recommendation changes when inventory runway changes.</p>
        </div>

        <div className="container-landing decision-spectrum-card">
          <div className="decision-spectrum-result">
            <span>ILLUSTRATIVE OUTCOME</span>
            <strong>{outcome}</strong>
            <h3>{title}</h3>
            <p>{copy}</p>
            <small>Interactive product logic preview — not a live merchant recommendation.</small>
          </div>

          <div className="decision-spectrum-controls">
            <label>
              <span><b>Inventory coverage</b><strong>{coverage}%</strong></span>
              <input
                type="range"
                min="0"
                max="100"
                value={coverage}
                onChange={(event) => setCoverage(Number(event.target.value))}
                onPointerUp={() => trackControl("coverage", coverage)}
                onKeyUp={() => trackControl("coverage", coverage)}
              />
              <small>Critical cover</small><small>Healthy runway</small>
            </label>
            <label>
              <span><b>Paid-demand pressure</b><strong>{demand}%</strong></span>
              <input
                type="range"
                min="0"
                max="100"
                value={demand}
                onChange={(event) => setDemand(Number(event.target.value))}
                onPointerUp={() => trackControl("demand", demand)}
                onKeyUp={() => trackControl("demand", demand)}
              />
              <small>Quiet</small><small>Aggressive</small>
            </label>
          </div>

          <div className="decision-spectrum-scale" style={{ "--decision-position": `${position}%` } as CSSProperties}>
            <div className="decision-spectrum-line"><i /></div>
            <div className="decision-spectrum-marker"><span>{outcome}</span></div>
            <div className="decision-spectrum-labels">
              <span>PAUSE<small>critical cover</small></span>
              <span>REDUCE<small>pressure too high</small></span>
              <span>HOLD<small>balanced</small></span>
              <span>SCALE<small>healthy runway</small></span>
            </div>
          </div>
        </div>
      </section>

      <section id="trust" className="trust-section">
        <div className="container-landing trust-grid">
          <div className="trust-copy">
            <p className="landing-kicker"><i /> Product truth, before product hype</p>
            <h2>Connected to the source. Clear about what is live.</h2>
            <p>Northstar is Shopify-first today. Meta and recommendation surfaces remain previewed until their sync and mapping pipeline is enabled. The landing page now reflects that same boundary.</p>
            <div className="trust-actions">
              <TrackedLink href="/signup" className="landing-button landing-button-dark" event="integration_cta_click" properties={{ origin: "trust" }}>
                Connect Shopify <span aria-hidden="true">↗</span>
              </TrackedLink>
              <a href="/security" className="landing-text-link landing-text-link-dark">Security & data <span aria-hidden="true">→</span></a>
            </div>
          </div>

          <div className="trust-board">
            <article>
              <div className="trust-source-head"><span className="trust-source-mark shopify">S</span><div><strong>Shopify</strong><small>Commerce source</small></div><b className="trust-live">LIVE</b></div>
              <p>Catalog, products, variants, inventory, locations, orders, refunds, sync health, and operating history.</p>
            </article>
            <article>
              <div className="trust-source-head"><span className="trust-source-mark meta">M</span><div><strong>Meta</strong><small>Paid demand</small></div><b className="trust-preview">PREVIEW</b></div>
              <p>Campaign mapping and paid-demand intelligence are shown as product previews until the provider pipeline is live.</p>
            </article>
            <div className="trust-principles">
              <span><i /> Read-only recommendations by default</span>
              <span><i /> No silent ad-budget changes</span>
              <span><i /> Explainable evidence behind every future recommendation</span>
              <span><i /> Disconnect and data-handling controls documented</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
