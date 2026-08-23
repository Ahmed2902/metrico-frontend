"use client";

import { useEffect, useState } from "react";

export function ForecastStory() {
  const [protectedScenario, setProtectedScenario] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setProtectedScenario((value) => !value), 5200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="forecast" className="forecast-story-section clarity-forecast-section">
      <div className="container-cinematic forecast-story-grid clarity-forecast-grid">
        <div className="forecast-story-copy clarity-forecast-copy">
          <p className="cinematic-kicker dark"><i /> Forecast → decision</p>
          <h2>See stockout risk before it costs you.</h2>
          <p>Northstar compares paid demand pressure with inventory coverage, then shows how the outcome changes if you follow the recommendation.</p>

          <div className="forecast-summary-card">
            <span>WITHOUT A CHANGE</span>
            <strong>Stockout in 6.8 days</strong>
            <p>Replenishment arrives in 11 days, creating a 4.2 day inventory gap.</p>
          </div>
          <div className="forecast-summary-card protected">
            <span>WITH NORTHSTAR&apos;S RECOMMENDATION</span>
            <strong>Coverage extends past replenishment</strong>
            <p>Reduce Meta spend 18% until incoming inventory is available.</p>
          </div>

          <div className="scenario-toggle" aria-label="Forecast scenario">
            <button type="button" className={!protectedScenario ? "active" : ""} onClick={() => setProtectedScenario(false)}>Current path</button>
            <button type="button" className={protectedScenario ? "active" : ""} onClick={() => setProtectedScenario(true)}>After recommendation</button>
          </div>
          <small className="forecast-disclaimer">Illustrative product scenario.</small>
        </div>

        <div className={`forecast-canvas clarity-forecast-canvas${protectedScenario ? " protected" : ""}`} aria-live="polite">
          <div className="forecast-canvas-head">
            <div><span>Cloud Runner / Black / 42</span><strong>Inventory coverage vs paid demand</strong></div>
            <div className="forecast-status"><span>{protectedScenario ? "AFTER RECOMMENDATION" : "CURRENT PATH"}</span><strong>{protectedScenario ? "Constraint avoided" : "Stockout in 6.8 days"}</strong></div>
          </div>

          <div className="clarity-forecast-scoreboard">
            <div><small>STOCK NOW</small><strong>186</strong><span>units</span></div>
            <div><small>REPLENISHMENT</small><strong>11</strong><span>days</span></div>
            <div><small>META SPEND</small><strong>{protectedScenario ? "−18%" : "+24%"}</strong><span>{protectedScenario ? "recommended" : "7d change"}</span></div>
          </div>

          <div className="clarity-chart-labels"><span>MORE INVENTORY</span><span>TIME →</span></div>
          <div className="forecast-chart-wrap clarity-chart-wrap">
            <svg className="forecast-chart" viewBox="0 0 920 380" role="img" aria-label="Inventory trajectory before and after recommendation">
              <g className="forecast-grid-lines"><path d="M70 70 H870" /><path d="M70 145 H870" /><path d="M70 220 H870" /><path d="M70 295 H870" /><path d="M70 55 V312" /><path d="M230 55 V312" /><path d="M390 55 V312" /><path d="M550 55 V312" /><path d="M710 55 V312" /><path d="M870 55 V312" /></g>
              <path className="forecast-stock-line current-path" d="M70 100 C190 122 300 151 400 184 C500 217 600 252 704 286 C758 302 815 309 870 312" />
              {protectedScenario ? <path className="forecast-stock-line protected-path" d="M70 100 C190 116 300 136 400 158 C500 180 600 202 704 224 C760 236 816 244 870 250" /> : null}
              <line className="forecast-replenishment-line" x1="790" y1="55" x2="790" y2="312" />
              <line className="forecast-marker-line" x1={protectedScenario ? "790" : "704"} y1="55" x2={protectedScenario ? "790" : "704"} y2="312" />
              <circle className="forecast-marker-dot" cx={protectedScenario ? "790" : "704"} cy={protectedScenario ? "233" : "286"} r="7" />
            </svg>
            <div className={`forecast-marker-card clarity-marker-card${protectedScenario ? " protected" : ""}`}>
              <span>{protectedScenario ? "REPLENISHMENT ARRIVES" : "STOCKOUT"}</span>
              <strong>{protectedScenario ? "Inventory still available" : "6.8 days"}</strong>
              <small>{protectedScenario ? "The reduced demand curve bridges the store to incoming stock." : "Inventory reaches zero 4.2 days before replenishment."}</small>
            </div>
            <div className="replenishment-tag">DAY 11 · INCOMING STOCK</div>
          </div>

          <div className="forecast-legend clarity-legend">
            <span><i className="stock" /> Current inventory path</span>
            {protectedScenario ? <span><i className="protected-stock" /> After recommendation</span> : null}
            <span><i className="replenishment" /> Replenishment arrives</span>
          </div>
        </div>
      </div>
    </section>
  );
}
