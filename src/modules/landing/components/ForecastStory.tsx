"use client";

import { useEffect, useState } from "react";

export function ForecastStory() {
  const [protectedScenario, setProtectedScenario] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setProtectedScenario((value) => !value), 4800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="forecast-story-section">
      <div className="container-cinematic forecast-story-grid">
        <div className="forecast-story-copy">
          <p className="cinematic-kicker dark"><i /> See it before it costs you</p>
          <h2>Don&apos;t just predict the outcome. <span>Change it.</span></h2>
          <p>
            Forecasting matters when it changes what you do. Compare the current trajectory with the outcome after a recommended budget adjustment.
          </p>
          <div className="scenario-toggle" aria-label="Forecast scenario">
            <button type="button" className={!protectedScenario ? "active" : ""} onClick={() => setProtectedScenario(false)}>Current trajectory</button>
            <button type="button" className={protectedScenario ? "active" : ""} onClick={() => setProtectedScenario(true)}>After recommendation</button>
          </div>
          <small className="forecast-disclaimer">Illustrative product scenario.</small>
        </div>

        <div className={`forecast-canvas${protectedScenario ? " protected" : ""}`} aria-live="polite">
          <div className="forecast-canvas-head">
            <div><span>Cloud Runner / Black / 42</span><strong>Demand vs. inventory</strong></div>
            <div className="forecast-status">
              <span>{protectedScenario ? "SIMULATED OUTCOME" : "CURRENT TRAJECTORY"}</span>
              <strong>{protectedScenario ? "Constraint avoided" : "Stockout in 6.8 days"}</strong>
            </div>
          </div>

          <div className="forecast-metrics">
            <div><span>FORECAST DEMAND</span><strong>1,420</strong><small>next 30 days</small></div>
            <div><span>STOCK ON HAND</span><strong>186</strong><small>units</small></div>
            <div><span>META SPEND</span><strong>{protectedScenario ? "−18%" : "+24%"}</strong><small>{protectedScenario ? "recommended" : "7d change"}</small></div>
            <div><span>RISK</span><strong>{protectedScenario ? "Protected" : "High"}</strong><small>{protectedScenario ? "after simulation" : "at current rate"}</small></div>
          </div>

          <div className="forecast-chart-wrap">
            <svg className="forecast-chart" viewBox="0 0 920 380" role="img" aria-label="Illustrative demand and inventory forecast chart">
              <g className="forecast-grid-lines">
                <path d="M70 70 H870" /><path d="M70 145 H870" /><path d="M70 220 H870" /><path d="M70 295 H870" />
                <path d="M70 55 V312" /><path d="M230 55 V312" /><path d="M390 55 V312" /><path d="M550 55 V312" /><path d="M710 55 V312" /><path d="M870 55 V312" />
              </g>
              <path className="forecast-confidence" d="M70 245 C185 222 245 176 345 186 C445 196 515 134 605 146 C700 158 780 112 870 126 L870 200 C780 182 710 218 610 207 C520 197 445 245 350 236 C250 228 178 265 70 285 Z" />
              <path className="forecast-demand-line" d="M70 264 C180 245 246 194 340 208 C438 223 504 166 594 175 C690 185 770 140 870 152" />
              <path className={`forecast-stock-line${protectedScenario ? " protected" : ""}`} d={protectedScenario ? "M70 112 C190 127 295 145 398 163 C500 181 604 204 706 224 C770 237 820 244 870 250" : "M70 112 C188 135 292 158 390 187 C486 216 585 244 670 276 C735 299 793 310 870 312"} />
              {!protectedScenario ? <path className="forecast-risk-tail" d="M670 276 C735 299 793 310 870 312" /> : null}
              <line className="forecast-marker-line" x1={protectedScenario ? "824" : "704"} y1="55" x2={protectedScenario ? "824" : "704"} y2="312" />
              <circle className="forecast-marker-dot" cx={protectedScenario ? "824" : "704"} cy={protectedScenario ? "242" : "286"} r="7" />
            </svg>
            <div className={`forecast-marker-card${protectedScenario ? " protected" : ""}`}>
              <span>{protectedScenario ? "WITH RECOMMENDATION" : "PROJECTED CONSTRAINT"}</span>
              <strong>{protectedScenario ? "Inventory protected" : "6.8 days"}</strong>
              <small>{protectedScenario ? "Spend pressure reduced before stock becomes the bottleneck." : "Current demand reaches the inventory floor before replenishment."}</small>
            </div>
          </div>

          <div className="forecast-legend">
            <span><i className="demand" /> Forecast demand</span>
            <span><i className="stock" /> Inventory trajectory</span>
            <span><i className="range" /> Confidence range</span>
          </div>
        </div>
      </div>
    </section>
  );
}
