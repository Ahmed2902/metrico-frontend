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
    stockPct: 82,
    demandPct: 42,
    action: "Increase spend to EGP 550–700/day",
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
    stockPct: 64,
    demandPct: 55,
    action: "Keep current spend",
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
    stockPct: 38,
    demandPct: 73,
    action: "Reduce spend by 20–30%",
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
    stockPct: 18,
    demandPct: 90,
    action: "Pause paid demand before stockout",
  },
] as const;

export function LandingHero() {
  const [index, setIndex] = useState(0);
  const active = states[index];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % states.length);
    }, 3600);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="top" className="hero-section">
      <div className="hero-grid" aria-hidden="true" />
      <div className="container-wide hero-layout">
        <div className="hero-copy">
          <p className="eyebrow">Inventory-aware advertising decisions</p>
          <h1>
            <span>Shopify tells you what you have.</span>
            <span>Meta tells you how your ads perform.</span>
            <strong>We tell you what to do next.</strong>
          </h1>
          <p className="hero-lede">
            Connect stock, sales velocity, and campaign performance before the next budget move.
          </p>
          <div className="hero-actions">
            <a className="button button-light" href="#product">See the product</a>
            <a className="quiet-link" href="#how-it-works">Watch a decision happen <span>↓</span></a>
          </div>
          <div className="hero-meta-row">
            <span>SHOPIFY CONNECTED</span>
            <span>META CONNECTED</span>
            <span>READ-ONLY V1</span>
          </div>
        </div>

        <div className="decision-console" aria-live="polite">
          <div className="console-head">
            <div>
              <span>LIVE DECISION / 04</span>
              <strong>{active.product}</strong>
              <small>{active.variant}</small>
            </div>
            <span className="console-sync"><i /> SYNCED</span>
          </div>

          <div className="console-sources">
            <article className="console-source source-shopify">
              <div className="source-head"><span>SHOPIFY</span><small>SUPPLY</small></div>
              <div className="source-value"><strong>{active.inventory}</strong><span>units</span></div>
              <dl>
                <div><dt>Velocity</dt><dd>{active.velocity}</dd></div>
                <div><dt>Coverage</dt><dd>{active.cover}</dd></div>
              </dl>
              <div className="source-meter"><i style={{ width: `${active.stockPct}%` }} /></div>
            </article>

            <div className="decision-junction" aria-hidden="true">
              <span className="junction-line junction-left"><i /></span>
              <div className="junction-node">◆</div>
              <span className="junction-line junction-right"><i /></span>
            </div>

            <article className="console-source source-meta">
              <div className="source-head"><span>META</span><small>DEMAND</small></div>
              <div className="source-value"><strong>{active.roas}</strong><span>ROAS</span></div>
              <dl>
                <div><dt>Spend</dt><dd>{active.spend}</dd></div>
                <div><dt>Pressure</dt><dd>{active.demandPct}%</dd></div>
              </dl>
              <div className="source-meter demand-meter"><i style={{ width: `${active.demandPct}%` }} /></div>
            </article>
          </div>

          <div key={active.decision} className={`console-result ${active.className}`}>
            <div>
              <span>SYSTEM DECISION</span>
              <strong>{active.decision}</strong>
            </div>
            <p>{active.action}</p>
          </div>

          <div className="console-state-nav" aria-label="Decision examples">
            {states.map((state, stateIndex) => (
              <button
                key={state.decision}
                type="button"
                className={stateIndex === index ? "active" : ""}
                onClick={() => setIndex(stateIndex)}
              >
                <span>{state.decision}</span><i />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="hero-signal-strip" aria-hidden="true">
        <div className="signal-strip-track">
          <span>ORDERS +24</span><i />
          <span>INVENTORY −17</span><i />
          <span>ROAS 4.2×</span><i />
          <span>VELOCITY +31%</span><i />
          <span>STOCKOUT RISK 3 DAYS</span><i />
          <span>DECISION UPDATED</span>
        </div>
      </div>
    </section>
  );
}
