"use client";

import { useState } from "react";
import { trackLandingEvent } from "../analytics";

export function ForecastStory() {
  const [protectedScenario, setProtectedScenario] = useState(false);

  const chooseScenario = (next: boolean) => {
    setProtectedScenario(next);
    trackLandingEvent("forecast_interaction", { scenario: next ? "recommendation_preview" : "current_path" });
  };

  return (
    <section id="forecast" className="forecast-section">
      <div className="container-landing forecast-grid">
        <div className="forecast-copy">
          <p className="landing-kicker landing-kicker-green"><i /> Forecast → decision</p>
          <h2>See the constraint before it becomes a stockout.</h2>
          <p>Shopify inventory and order history can already show the runway. The second scenario demonstrates how a future paid-demand recommendation could change that path once Meta sync is enabled.</p>

          <div className="forecast-summary-grid">
            <article className="forecast-summary-card">
              <span>CURRENT SHOPIFY PATH</span>
              <strong>Stockout in 6.8 days</strong>
              <p>Replenishment arrives in 11 days, leaving a 4.2-day projected inventory gap.</p>
            </article>
            <article className="forecast-summary-card forecast-summary-preview">
              <span>RECOMMENDATION PREVIEW</span>
              <strong>Coverage extends past replenishment</strong>
              <p>Illustrative outcome after reducing paid demand pressure by 18%.</p>
            </article>
          </div>

          <div className="forecast-toggle" aria-label="Forecast scenario">
            <button type="button" aria-pressed={!protectedScenario} className={!protectedScenario ? "is-active" : ""} onClick={() => chooseScenario(false)}>Current path</button>
            <button type="button" aria-pressed={protectedScenario} className={protectedScenario ? "is-active" : ""} onClick={() => chooseScenario(true)}>Recommendation preview</button>
          </div>
          <small className="forecast-disclaimer">Illustrative product scenario. Meta-driven recommendations are not presented as live until the provider pipeline is connected.</small>
        </div>

        <div className={`forecast-canvas${protectedScenario ? " is-protected" : ""}`} aria-live="polite">
          <div className="forecast-canvas-head">
            <div><span>Cloud Runner / Black / 42</span><strong>Inventory coverage vs demand</strong></div>
            <div className="forecast-status"><span>{protectedScenario ? "RECOMMENDATION PREVIEW" : "CURRENT SHOPIFY PATH"}</span><strong>{protectedScenario ? "Constraint avoided" : "Stockout in 6.8 days"}</strong></div>
          </div>

          <div className="forecast-scoreboard">
            <div><small>STOCK NOW</small><strong>186</strong><span>units</span></div>
            <div><small>REPLENISHMENT</small><strong>11</strong><span>days</span></div>
            <div><small>PAID PRESSURE</small><strong>{protectedScenario ? "−18%" : "+24%"}</strong><span>{protectedScenario ? "preview action" : "illustrative"}</span></div>
          </div>

          <div className="forecast-chart-labels"><span>MORE INVENTORY</span><span>TIME →</span></div>
          <div className="forecast-chart-wrap">
            <svg className="forecast-chart" viewBox="0 0 920 380" role="img" aria-label="Inventory trajectory before and after an illustrative recommendation">
              <g className="forecast-grid-lines"><path d="M70 70 H870" /><path d="M70 145 H870" /><path d="M70 220 H870" /><path d="M70 295 H870" /><path d="M70 55 V312" /><path d="M230 55 V312" /><path d="M390 55 V312" /><path d="M550 55 V312" /><path d="M710 55 V312" /><path d="M870 55 V312" /></g>
              <path className="forecast-stock-line current-path" d="M70 100 C190 122 300 151 400 184 C500 217 600 252 704 286 C758 302 815 309 870 312" />
              {protectedScenario ? <path className="forecast-stock-line protected-path" d="M70 100 C190 116 300 136 400 158 C500 180 600 202 704 224 C760 236 816 244 870 250" /> : null}
              <line className="forecast-replenishment-line" x1="790" y1="55" x2="790" y2="312" />
              <line className="forecast-marker-line" x1={protectedScenario ? "790" : "704"} y1="55" x2={protectedScenario ? "790" : "704"} y2="312" />
              <circle className="forecast-marker-dot" cx={protectedScenario ? "790" : "704"} cy={protectedScenario ? "233" : "286"} r="7" />
            </svg>
            <div className={`forecast-marker-card${protectedScenario ? " is-protected" : ""}`}>
              <span>{protectedScenario ? "REPLENISHMENT ARRIVES" : "PROJECTED STOCKOUT"}</span>
              <strong>{protectedScenario ? "Inventory remains available" : "6.8 days"}</strong>
              <small>{protectedScenario ? "The preview demand adjustment bridges the store to incoming stock." : "Inventory reaches zero before replenishment."}</small>
            </div>
            <div className="replenishment-tag">DAY 11 · INCOMING STOCK</div>
          </div>

          <div className="forecast-legend">
            <span><i className="stock" /> Current inventory path</span>
            {protectedScenario ? <span><i className="protected-stock" /> Recommendation preview</span> : null}
            <span><i className="replenishment" /> Replenishment arrives</span>
          </div>
        </div>
      </div>
    </section>
  );
}
