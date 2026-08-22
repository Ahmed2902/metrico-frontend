"use client";

import { useEffect, useState } from "react";

const stages = [
  { day: "DAY 14", inventory: 143, cover: "46 days", velocity: "3.1/day", roas: "4.8×", decision: "SCALE", className: "is-scale", stock: 88, demand: 34, note: "Efficient demand. Plenty of inventory." },
  { day: "DAY 09", inventory: 96, cover: "24 days", velocity: "4.0/day", roas: "3.9×", decision: "HOLD", className: "is-hold", stock: 64, demand: 48, note: "Demand and coverage are balanced." },
  { day: "DAY 06", inventory: 82, cover: "9 days", velocity: "9.3/day", roas: "3.1×", decision: "REDUCE", className: "is-reduce", stock: 42, demand: 70, note: "Coverage is collapsing faster than planned." },
  { day: "DAY 03", inventory: 37, cover: "3 days", velocity: "14.2/day", roas: "4.2×", decision: "PAUSE", className: "is-pause", stock: 18, demand: 91, note: "Protect the remaining stock before it disappears." },
] as const;

export function ForecastStory() {
  const [index, setIndex] = useState(0);
  const active = stages[index];

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % stages.length), 3200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="section forecast-section">
      <div className="container-wide forecast-layout">
        <div className="forecast-copy">
          <p className="eyebrow">Watch one SKU change</p>
          <h2>Inventory changes the answer before ROAS changes.</h2>
          <p>
            The same campaign can move from SCALE to PAUSE while the ads still look healthy. The useful signal is how demand changes the time you have left.
          </p>
          <div className="forecast-timeline">
            {stages.map((stage, stageIndex) => (
              <button
                key={stage.day}
                type="button"
                className={stageIndex === index ? "active" : ""}
                onClick={() => setIndex(stageIndex)}
              >
                <span>{stage.day}</span>
                <strong>{stage.inventory} units</strong>
                <em className={stage.className}>{stage.decision}</em>
              </button>
            ))}
          </div>
        </div>

        <div className="forecast-machine" aria-live="polite">
          <div className="machine-head">
            <div><small>SKU / HOOD-BLK-XL</small><strong>Classic Hoodie · Black / XL</strong></div>
            <span>{active.day}</span>
          </div>

          <div className="machine-number">
            <span>UNITS LEFT</span>
            <strong key={active.inventory}>{active.inventory}</strong>
            <small>{active.cover} cover</small>
          </div>

          <div className="pressure-chart" aria-label="Inventory coverage versus paid demand pressure">
            <div className="pressure-row stock-pressure"><span>INVENTORY COVERAGE</span><div><i style={{ width: `${active.stock}%` }} /></div><b>{active.stock}%</b></div>
            <div className="pressure-row demand-pressure"><span>PAID DEMAND</span><div><i style={{ width: `${active.demand}%` }} /></div><b>{active.demand}%</b></div>
            <div className="pressure-cross" aria-hidden="true"><span>◆</span></div>
          </div>

          <div className="machine-data">
            <div><span>VELOCITY</span><strong>{active.velocity}</strong></div>
            <div><span>ROAS</span><strong>{active.roas}</strong></div>
            <div><span>STOCK COVER</span><strong>{active.cover}</strong></div>
          </div>

          <div key={active.decision} className={`machine-decision ${active.className}`}>
            <div><span>DECISION UPDATED</span><strong>{active.decision}</strong></div>
            <p>{active.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
