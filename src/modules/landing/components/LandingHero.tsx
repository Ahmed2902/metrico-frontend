"use client";

import { useEffect, useMemo, useState } from "react";

const states = [
  { label: "SCALE", className: "is-scale", stock: "143 units", cover: "46 days cover", roas: "4.8× ROAS", note: "Inventory can absorb more demand." },
  { label: "HOLD", className: "is-hold", stock: "96 units", cover: "24 days cover", roas: "3.9× ROAS", note: "Performance and stock are balanced." },
  { label: "REDUCE", className: "is-reduce", stock: "64 units", cover: "9 days cover", roas: "3.4× ROAS", note: "Demand is beginning to outrun supply." },
  { label: "PAUSE", className: "is-pause", stock: "37 units", cover: "3 days cover", roas: "4.2× ROAS", note: "A stockout is now likely before replenishment." },
] as const;

export function LandingHero() {
  const [index, setIndex] = useState(0);
  const active = states[index];
  const nextLabel = useMemo(() => states[(index + 1) % states.length].label, [index]);

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % states.length), 2600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="top" className="hero-section">
      <div className="hero-orbit hero-orbit-a" aria-hidden="true" />
      <div className="hero-orbit hero-orbit-b" aria-hidden="true" />
      <div className="container-wide hero-layout">
        <div className="hero-copy">
          <p className="eyebrow">Inventory intelligence for performance marketing</p>
          <h1>Know when to push demand.<br />Know when to pull back.</h1>
          <p className="hero-lede">Connect Shopify and Meta to turn stock, sales velocity, and campaign performance into one clear operating decision.</p>
          <div className="hero-actions">
            <a className="button button-light" href="#product">See the product</a>
            <a className="quiet-link" href="#how-it-works">How it works <span>↘</span></a>
          </div>
        </div>

        <div className="decision-stage" aria-live="polite">
          <div className="decision-kicker">CURRENT DECISION</div>
          <div key={active.label} className={`decision-word ${active.className}`}>{active.label}</div>
          <div className="decision-data">
            <span>{active.stock}</span><span>{active.cover}</span><span>{active.roas}</span>
          </div>
          <p className="decision-note">{active.note}</p>
          <div className="decision-progress" aria-hidden="true"><i key={`${active.label}-progress`} /></div>
          <div className="decision-next">NEXT SIGNAL <span>{nextLabel}</span></div>
        </div>
      </div>
      <div className="signal-marquee" aria-hidden="true">
        <div className="signal-marquee-track">
          {Array.from({ length: 2 }).map((_, group) => (
            <div className="signal-marquee-group" key={group}>
              <span>SHOPIFY ORDERS</span><i />
              <span>INVENTORY</span><i />
              <span>SALES VELOCITY</span><i />
              <span>META SPEND</span><i />
              <span>ROAS</span><i />
              <span>STOCKOUT RISK</span><i />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
