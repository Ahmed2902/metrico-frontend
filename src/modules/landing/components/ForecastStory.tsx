"use client";

import { useState } from "react";
import { trackLandingEvent } from "../analytics";

export function ForecastStory() {
  const [recommended, setRecommended] = useState(false);

  const selectScenario = (next: boolean) => {
    setRecommended(next);
    trackLandingEvent("forecast_interaction", { scenario: next ? "recommended_allocation" : "current_trajectory" });
  };

  return (
    <section id="forecast" className="forecast-section nl-forecast" data-track-view="forecast_view">
      <div className="container-landing forecast-grid">
        <div className="forecast-copy">
          <p className="landing-kicker landing-kicker-green"><i /> Forecasting + inventory intelligence</p>
          <h2>See demand collide with inventory before it happens.</h2>
          <p>Northstar combines the store&apos;s recent demand pattern with paid pressure and replenishment timing to make the constraint visible before a campaign buys demand the business cannot safely fulfill.</p>
          <div className="nl-forecast-facts">
            <article><span>CURRENT COVER</span><strong>6.8 days</strong><p>Projected inventory runway under the current demand trajectory.</p></article>
            <article><span>REPLENISHMENT</span><strong>11 days</strong><p>Incoming stock arrives after the projected coverage gap.</p></article>
          </div>
          <div className="forecast-toggle" aria-label="Forecast scenario">
            <button type="button" aria-pressed={!recommended} className={!recommended ? "is-active" : ""} onClick={() => selectScenario(false)}>Current trajectory</button>
            <button type="button" aria-pressed={recommended} className={recommended ? "is-active" : ""} onClick={() => selectScenario(true)}>Recommended allocation</button>
          </div>
          <small className="forecast-disclaimer">Illustrative scenario. Production recommendations should only appear when required provider data, product mapping, and forecast evidence meet the product&apos;s confidence rules.</small>
        </div>

        <div className={`forecast-canvas nl-forecast-canvas${recommended ? " is-protected" : ""}`} aria-live="polite">
          <div className="forecast-canvas-head">
            <div><span>CLOUD RUNNER · BLACK / 42</span><strong>Expected inventory vs demand</strong></div>
            <div className="forecast-status"><span>{recommended ? "RECOMMENDED ALLOCATION" : "CURRENT TRAJECTORY"}</span><strong>{recommended ? "Coverage bridges replenishment" : "Projected gap before restock"}</strong></div>
          </div>

          <div className="forecast-scoreboard">
            <div><small>AVAILABLE</small><strong>186</strong><span>units</span></div>
            <div><small>INCOMING</small><strong>72</strong><span>in 11 days</span></div>
            <div><small>PAID PRESSURE</small><strong>{recommended ? "−18%" : "+24%"}</strong><span>scenario</span></div>
          </div>

          <div className="forecast-chart-labels"><span>INVENTORY</span><span>TIME →</span></div>
          <div className="forecast-chart-wrap">
            <svg className="forecast-chart" viewBox="0 0 920 380" role="img" aria-label="Illustrative inventory trajectory compared with replenishment timing">
              <g className="forecast-grid-lines"><path d="M70 70 H870" /><path d="M70 145 H870" /><path d="M70 220 H870" /><path d="M70 295 H870" /><path d="M70 55 V312" /><path d="M230 55 V312" /><path d="M390 55 V312" /><path d="M550 55 V312" /><path d="M710 55 V312" /><path d="M870 55 V312" /></g>
              <path className="forecast-stock-line current-path" d="M70 100 C190 122 300 151 400 184 C500 217 600 252 704 286 C758 302 815 309 870 312" />
              {recommended ? <path className="forecast-stock-line protected-path" d="M70 100 C190 116 300 136 400 158 C500 180 600 202 704 224 C760 236 816 244 870 250" /> : null}
              <line className="forecast-replenishment-line" x1="790" y1="55" x2="790" y2="312" />
              <line className="forecast-marker-line" x1={recommended ? "790" : "704"} y1="55" x2={recommended ? "790" : "704"} y2="312" />
              <circle className="forecast-marker-dot" cx={recommended ? "790" : "704"} cy={recommended ? "233" : "286"} r="7" />
            </svg>
            <div className={`forecast-marker-card${recommended ? " is-protected" : ""}`}>
              <span>{recommended ? "REPLENISHMENT REACHED" : "PROJECTED INVENTORY GAP"}</span>
              <strong>{recommended ? "Inventory remains available" : "6.8 days"}</strong>
              <small>{recommended ? "Reduced paid pressure allows the sample product to bridge to incoming stock." : "The expected trajectory reaches the safety boundary before replenishment."}</small>
            </div>
            <div className="replenishment-tag">DAY 11 · INCOMING STOCK</div>
          </div>

          <div className="forecast-legend">
            <span><i className="stock" /> Current trajectory</span>
            {recommended ? <span><i className="protected-stock" /> Recommended allocation</span> : null}
            <span><i className="replenishment" /> Replenishment</span>
          </div>
        </div>
      </div>
    </section>
  );
}
