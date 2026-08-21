"use client";

import { useEffect, useState } from "react";

const states = [
  {
    decision: "SCALE",
    className: "is-scale",
    product: "Linen Shirt",
    variant: "White / L",
    inventory: "143",
    velocity: "3.1/day",
    cover: "46 days",
    spend: "EGP 410/day",
    roas: "4.8×",
    outcome: "Inventory can safely absorb more paid demand.",
    suggested: "EGP 550–700/day",
    stockPct: 78,
    demandPct: 36,
  },
  {
    decision: "HOLD",
    className: "is-hold",
    product: "Everyday Tee",
    variant: "Sand / M",
    inventory: "96",
    velocity: "4.0/day",
    cover: "24 days",
    spend: "EGP 530/day",
    roas: "3.9×",
    outcome: "Current demand and stock coverage are balanced.",
    suggested: "Keep current spend",
    stockPct: 62,
    demandPct: 54,
  },
  {
    decision: "REDUCE",
    className: "is-reduce",
    product: "Running Shoe",
    variant: "Gray / 44",
    inventory: "82",
    velocity: "9.3/day",
    cover: "9 days",
    spend: "EGP 760/day",
    roas: "3.1×",
    outcome: "Demand is compressing stock coverage too quickly.",
    suggested: "Reduce 20–30%",
    stockPct: 38,
    demandPct: 72,
  },
  {
    decision: "PAUSE",
    className: "is-pause",
    product: "Classic Hoodie",
    variant: "Black / XL",
    inventory: "37",
    velocity: "14.2/day",
    cover: "3 days",
    spend: "EGP 1,240/day",
    roas: "4.2×",
    outcome: "A stockout is likely before the next replenishment.",
    suggested: "Pause paid demand",
    stockPct: 18,
    demandPct: 88,
  },
] as const;

export function LandingHero() {
  const [index, setIndex] = useState(0);
  const active = states[index];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % states.length);
    }, 3800);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="top" className="hero-section">
      <div className="hero-grid-bg" aria-hidden="true" />
      <div className="container-wide hero-layout">
        <div className="hero-copy">
          <p className="eyebrow">Inventory-aware performance marketing</p>
          <h1>
            Shopify tells you <span>what you have.</span><br />
            Meta tells you <span>how your ads perform.</span>
          </h1>
          <p className="hero-punch">We tell you what to do next.</p>
          <p className="hero-lede">
            One decision layer between inventory and paid demand — so strong ad performance never hides a stock problem, and healthy stock never hides a scale opportunity.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="#product">See the product</a>
            <a className="button button-ghost" href="#how-it-works">How it works <span>↓</span></a>
          </div>
          <div className="hero-trust-row">
            <span><i className="source-dot shopify-dot" /> Shopify data</span>
            <span><i className="source-dot meta-dot" /> Meta Ads</span>
            <span className="trust-note">Read-only recommendations in V1</span>
          </div>
        </div>

        <div className="engine-shell" aria-live="polite">
          <div key={`${active.inventory}-watermark`} className="engine-watermark" aria-hidden="true">
            <strong>{active.inventory}</strong>
            <span>UNITS</span>
          </div>

          <div className="engine-topbar">
            <div>
              <span className="engine-overline">LIVE DECISION ENGINE</span>
              <strong key={`${active.product}-title`}>{active.product}</strong>
              <small>{active.variant}</small>
            </div>
            <span className="live-pill"><i /> ANALYZING</span>
          </div>

          <div className="engine-sources">
            <article className="source-card source-shopify">
              <div className="source-card-head"><span className="source-icon">S</span><span>SHOPIFY</span></div>
              <div className="source-primary"><strong>{active.inventory}</strong><span>units available</span></div>
              <dl>
                <div><dt>Sales velocity</dt><dd>{active.velocity}</dd></div>
                <div><dt>Stock cover</dt><dd>{active.cover}</dd></div>
              </dl>
              <div className="metric-track"><i style={{ width: `${active.stockPct}%` }} /></div>
            </article>

            <div className="engine-merge" aria-hidden="true">
              <span className="merge-line merge-line-left"><i /></span>
              <div className="merge-core"><b>×</b><small>CONTEXT</small></div>
              <span className="merge-line merge-line-right"><i /></span>
            </div>

            <article className="source-card source-meta">
              <div className="source-card-head"><span className="source-icon">M</span><span>META</span></div>
              <div className="source-primary"><strong>{active.roas}</strong><span>return on ad spend</span></div>
              <dl>
                <div><dt>Daily spend</dt><dd>{active.spend}</dd></div>
                <div><dt>Demand pressure</dt><dd>{active.demandPct}%</dd></div>
              </dl>
              <div className="metric-track demand-track"><i style={{ width: `${active.demandPct}%` }} /></div>
            </article>
          </div>

          <div key={active.decision} className={`engine-result ${active.className}`}>
            <div className="result-signal">
              <span>RECOMMENDATION</span>
              <strong>{active.decision}</strong>
            </div>
            <div className="result-copy">
              <p>{active.outcome}</p>
              <span>{active.suggested}</span>
            </div>
          </div>

          <div className="engine-state-nav" aria-label="Recommendation examples">
            {states.map((state, stateIndex) => (
              <button
                key={state.decision}
                type="button"
                className={stateIndex === index ? "active" : ""}
                onClick={() => setIndex(stateIndex)}
              >
                <span>{state.decision}</span>
                <i />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="hero-signal-bar" aria-hidden="true">
        <div className="signal-track">
          <span>ORDERS +24</span><i />
          <span>INVENTORY −17</span><i />
          <span>ROAS 4.2×</span><i />
          <span>VELOCITY +31%</span><i />
          <span>STOCKOUT RISK 3 DAYS</span><i />
          <span>RECOMMENDATION UPDATED</span>
        </div>
      </div>
    </section>
  );
}
