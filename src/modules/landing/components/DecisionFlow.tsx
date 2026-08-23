"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export function DecisionFlow() {
  const runwayRef = useRef<HTMLElement | null>(null);
  const [runwayActive, setRunwayActive] = useState(false);

  useEffect(() => {
    const element = runwayRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.42) {
          setRunwayActive(true);
          observer.disconnect();
        }
      },
      { threshold: [0.42] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how-it-works" className="decision-story-section">
      <div className="container-landing">
        <header className="landing-split-heading">
          <div>
            <p className="landing-kicker landing-kicker-green"><i /> Why Northstar exists</p>
            <h2>Good ad performance can still create a bad business outcome.</h2>
          </div>
          <p>Shopify tells you what is happening in supply. Paid-demand platforms tell you how acquisition is performing. The useful decision appears only when those signals are evaluated together.</p>
        </header>

        <div className="decision-chapters">
          <article className="decision-chapter decision-chapter-dark">
            <div className="decision-chapter-copy">
              <span>01 / ONE CAMPAIGN, TWO TRUTHS</span>
              <h3>Your campaign wants more budget. Your inventory wants more time.</h3>
              <p>A strong campaign can still create a stockout. Northstar&apos;s recommendation layer is designed to resolve that conflict instead of optimizing either system in isolation.</p>
              <a href="#forecast">See the forecast <span aria-hidden="true">↗</span></a>
            </div>

            <div className="signal-comparison" aria-label="Shopify live data and future Meta demand signal">
              <article className="signal-card signal-card-shopify">
                <div className="signal-card-label"><span>SHOPIFY</span><small>LIVE SUPPLY</small></div>
                <strong>6.8d</strong>
                <p>Coverage ends before the next replenishment window.</p>
                <dl>
                  <div><dt>Inventory</dt><dd>186 units</dd></div>
                  <div><dt>Sell-through</dt><dd>+31%</dd></div>
                  <div><dt>Incoming stock</dt><dd>11 days</dd></div>
                </dl>
                <footer><span>STORE REALITY</span><b>Stockout risk rising</b></footer>
              </article>

              <article className="signal-card signal-card-meta">
                <div className="signal-card-label"><span>META</span><small>PREVIEW</small></div>
                <strong>4.2×</strong>
                <p>Illustrative paid-demand efficiency remains strong.</p>
                <dl>
                  <div><dt>Daily spend</dt><dd>EGP 1,950</dd></div>
                  <div><dt>7d change</dt><dd>+24%</dd></div>
                  <div><dt>Pressure</dt><dd>Rising</dd></div>
                </dl>
                <footer><span>FUTURE SIGNAL</span><b>Campaign wants to scale</b></footer>
              </article>

              <div className="signal-decision-preview">
                <span>RECOMMENDATION PREVIEW</span>
                <strong>Reduce paid pressure 18%</strong>
                <small>Available after Meta connection + recommendation pipeline.</small>
              </div>
            </div>
          </article>

          <article
            id="decision-runway"
            ref={runwayRef}
            className={`decision-chapter decision-chapter-blue${runwayActive ? " is-runway-active" : ""}`}
            data-track-view="decision_runway_view"
          >
            <div className="decision-chapter-copy">
              <span>02 / THE DECISION RUNWAY</span>
              <h3>See exactly how one signal changes the next.</h3>
              <p>The runway is Northstar&apos;s visual language for reasoning: data becomes a forecast, the forecast becomes risk, and risk becomes an action you can inspect.</p>
              <a href="#product">See the product surface <span aria-hidden="true">↗</span></a>
            </div>

            <div className="decision-runway" aria-label="Decision runway from paid demand to action">
              <div className="runway-line" aria-hidden="true"><i /></div>

              <RunwayStep index="01" label="PAID PRESSURE" value="+24%" copy="Illustrative spend increase." delay="0ms" />
              <RunwayStep index="02" label="FORECAST DEMAND" value="+17%" copy="Expected velocity moves up." delay="520ms" />
              <RunwayStep index="03" label="STOCK COVER" value="6.8d" copy="Supply becomes the constraint." delay="1040ms" />
              <RunwayStep index="04" label="NEXT MOVE" value="−18%" copy="Reduce pressure until stock arrives." delay="1560ms" action />

              <div className="runway-result">
                <span>PREVIEW DECISION</span>
                <strong>Scale later. Protect inventory now.</strong>
                <small>Meta-powered recommendations remain gated until provider sync is live.</small>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function RunwayStep({ index, label, value, copy, delay, action = false }: { index: string; label: string; value: string; copy: string; delay: string; action?: boolean }) {
  return (
    <div className={`runway-step${action ? " runway-step-action" : ""}`} style={{ "--runway-delay": delay } as CSSProperties}>
      <span>{index}</span>
      <small>{label}</small>
      <strong>{value}</strong>
      <p>{copy}</p>
    </div>
  );
}
