"use client";

import { useState } from "react";
import { trackLandingEvent } from "../analytics";

export function ForecastStory() {
  const [protectedScenario, setProtectedScenario] = useState(false);

  const chooseScenario = (next: boolean) => {
    setProtectedScenario(next);
    trackLandingEvent("forecast_interaction", { scenario: next ? "recommendation_preview" : "baseline_preview" });
  };

  return (
    <section id="forecast" className="forecast-section">
      <div className="container-landing forecast-grid">
        <div className="forecast-copy">
          <p className="landing-kicker landing-kicker-green"><i /> Forecast product preview</p>
          <h2>See how the constraint can become visible before the stockout.</h2>
          <p>This interactive sample demonstrates the forecasting layer Northstar is being built toward. Shopify operating history is live today; projected stockout timing and Meta-aware recommendations stay clearly labeled as preview until those engines are enabled.</p>

          <div className="forecast-summary-grid">
            <article className="forecast-summary-card">
              <span>BASELINE PREVIEW</span>
              <strong>Sample stockout in 6.8 days</strong>
              <p>Illustrative scenario where replenishment arrives after the projected inventory gap.</p>
            </article>
            <article className="forecast-summary-card forecast-summary-preview">
              <span>RECOMMENDATION PREVIEW</span>
              <strong>Sample coverage extends past replenishment</strong>
              <p>Illustrative outcome after reducing paid-demand pressure by 18%.</p>
            </article>
          </div>

          <div className="forecast-toggle" aria-label="Forecast preview scenario">
            <button type="button" aria-pressed={!protectedScenario} className={!protectedScenario ? "is-active" : ""} onClick={() => chooseScenario(false)}>Baseline preview</button>
            <button type="button" aria-pressed={protectedScenario} className={protectedScenario ? "is-active" : ""} onClick={() => chooseScenario(true)}>Recommendation preview</button>
          </div>
          <small className="forecast-disclaimer">Sample product scenario only. Projected timing and Meta-driven actions are not represented as live merchant outputs.</small>
        </div>

        <div className={`forecast-canvas${protectedScenario ? " is-protected" : ""}`} aria-live="polite">
          <div className="forecast-canvas-head">
            <div><span>SAMPLE · Cloud Runner / Black / 42</span><strong>Inventory coverage vs demand</strong></div>
            <div className="forecast-status"><span>{protectedScenario ? "RECOMMENDATION PREVIEW" : "BASELINE PREVIEW"}</span><strong>{protectedScenario ? "Sample constraint avoided" : "Sample stockout in 6.8 days"}</strong></div>
          </div>

          <div className="forecast-scoreboard">
            <div><small>SAMPLE STOCK</small><strong>186</strong><span>units</span></div>
            <div><small>SAMPLE REPLENISHMENT</small><strong>11</strong><span>days</span></div>
            <div><small>PAID PRESSURE</small><strong>{protectedScenario ? "−18%" : "+24%"}</strong><span>illustrative</span></div>
          </div>

          <div className="forecast-chart-labels"><span>MORE INVENTORY</span><span>TIME →</span></div>
          <div className="forecast-chart-wrap">
            <svg className="forecast-chart" viewBox="0 0 920 380" role="img" aria-label="Sample inventory trajectory before and after an illustrative recommendation">
              <g className="forecast-grid-lines"><path d="M70 70 H870" /><path d="M70 145 H870" /><path d="M70 220 H870" /><path d="M70 295 H870" /><path d="M70 55 V312" /><path d="M230 55 V312" /><path d="M390 55 V312" /><path d="M550 55 V312" /><path d="M710 55 V312" /><path d="M870 55 V312" /></g>
              <path className="forecast-stock-line current-path" d="M70 100 C190 122 300 151 400 184 C500 217 600 252 704 286 C758 302 815 309 870 312" />
              {protectedScenario ? <path className="forecast-stock-line protected-path" d="M70 100 C190 116 300 136 400 158 C500 180 600 202 704 224 C760 236 816 244 870 250" /> : null}
              <line className="forecast-replenishment-line" x1="790" y1="55" x2="790" y2="312" />
              <line className="forecast-marker-line" x1={protectedScenario ? "790" : "704"} y1="55" x2={protectedScenario ? "790" : "704"} y2="312" />
              <circle className="forecast-marker-dot" cx={protectedScenario ? "790" : "704"} cy={protectedScenario ? "233" : "286"} r="7" />
            </svg>
            <div className={`forecast-marker-card${protectedScenario ? " is-protected" : ""}`}>
              <span>{protectedScenario ? "SAMPLE REPLENISHMENT" : "SAMPLE PROJECTED STOCKOUT"}</span>
              <strong>{protectedScenario ? "Inventory remains available" : "6.8 days"}</strong>
              <small>{protectedScenario ? "The preview demand adjustment bridges the sample store to incoming stock." : "The sample trajectory reaches zero before replenishment."}</small>
            </div>
            <div className="replenishment-tag">SAMPLE · DAY 11 INCOMING STOCK</div>
          </div>

          <div className="forecast-legend">
            <span><i className="stock" /> Baseline preview</span>
            {protectedScenario ? <span><i className="protected-stock" /> Recommendation preview</span> : null}
            <span><i className="replenishment" /> Sample replenishment</span>
          </div>
        </div>
      </div>
    </section>
  );
}
