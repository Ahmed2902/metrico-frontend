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
          <p>Shopify provides the operating facts. Paid-demand platforms provide acquisition pressure. The future decision layer joins those signals only after each source is connected and trustworthy.</p>
        </header>

        <div className="decision-chapters">
          <article className="decision-chapter decision-chapter-dark">
            <div className="decision-chapter-copy">
              <span>01 / ONE CAMPAIGN, TWO TRUTHS</span>
              <h3>Your campaign wants more budget. Your inventory wants more time.</h3>
              <p>This sample scenario shows the conflict Northstar is being built to resolve. Shopify facts are live in the product today; paid-demand and combined recommendation outputs remain preview surfaces.</p>
              <a href="#forecast">See the forecast preview <span aria-hidden="true">↗</span></a>
            </div>

            <div className="signal-comparison" aria-label="Sample Shopify operating facts and future Meta demand signal">
              <article className="signal-card signal-card-shopify">
                <div className="signal-card-label"><span>SHOPIFY</span><small>SOURCE LIVE · SAMPLE DATA</small></div>
                <strong>186</strong>
                <p>Sample inventory state built from the same Shopify facts Northstar already synchronizes.</p>
                <dl>
                  <div><dt>Inventory</dt><dd>186 units</dd></div>
                  <div><dt>30d net demand</dt><dd>128 units</dd></div>
                  <div><dt>Incoming</dt><dd>72 units</dd></div>
                </dl>
                <footer><span>LIVE SOURCE CAPABILITY</span><b>Operating facts ready</b></footer>
              </article>

              <article className="signal-card signal-card-meta">
                <div className="signal-card-label"><span>META</span><small>PREVIEW</small></div>
                <strong>4.2×</strong>
                <p>Illustrative paid-demand efficiency for the future connected scenario.</p>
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
                <small>Illustrative until Meta connection, mapping, forecasting, and recommendation layers are enabled.</small>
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
              <h3>See exactly how one signal can change the next.</h3>
              <p>The runway is Northstar&apos;s visual language for the planned reasoning layer: data becomes a forecast, the forecast becomes risk, and risk becomes an action you can inspect.</p>
              <a href="#product">See the product surface <span aria-hidden="true">↗</span></a>
            </div>

            <div className="decision-runway" aria-label="Preview decision runway from paid demand to action">
              <div className="runway-line" aria-hidden="true"><i /></div>

              <RunwayStep index="01" label="PAID PRESSURE" value="+24%" copy="Illustrative spend increase." delay="0ms" />
              <RunwayStep index="02" label="FORECAST DEMAND" value="+17%" copy="Preview expected velocity." delay="520ms" />
              <RunwayStep index="03" label="STOCK COVER" value="6.8d" copy="Preview supply constraint." delay="1040ms" />
              <RunwayStep index="04" label="NEXT MOVE" value="−18%" copy="Illustrative recommended action." delay="1560ms" action />

              <div className="runway-result">
                <span>PREVIEW DECISION</span>
                <strong>Scale later. Protect inventory now.</strong>
                <small>Combined recommendations remain gated until Meta sync, mapping, and forecasting are live.</small>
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
