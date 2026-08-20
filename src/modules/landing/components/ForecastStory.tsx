export function ForecastStory() {
  return (
    <section className="section section-dark forecast-section">
      <div className="container-wide forecast-grid">
        <div className="forecast-copy">
          <p className="eyebrow">Forecast before the stockout</p>
          <h2>See demand accelerate before inventory hits zero.</h2>
          <p>
            A strong ROAS can still be the wrong signal to scale. We layer sales velocity and inventory coverage over ad performance so the tradeoff is visible early.
          </p>
          <div className="forecast-steps">
            <div><span>01</span><strong>Demand rises</strong><p>Ads increase product velocity.</p></div>
            <div><span>02</span><strong>Coverage compresses</strong><p>Days of stock fall faster than expected.</p></div>
            <div><span>03</span><strong>Decision changes</strong><p>SCALE becomes REDUCE or PAUSE.</p></div>
          </div>
        </div>

        <div className="forecast-visual" aria-label="Inventory forecast example">
          <div className="forecast-meta">
            <span>CLASSIC HOODIE / BLACK / XL</span>
            <span>NEXT 14 DAYS</span>
          </div>
          <div className="chart-shell">
            <div className="chart-grid" aria-hidden="true" />
            <svg viewBox="0 0 720 360" role="img" aria-label="Inventory falling as demand rises">
              <path className="chart-demand" d="M20 282 C130 258 210 238 300 210 C390 180 510 112 700 70" />
              <path className="chart-stock" d="M20 70 C120 82 210 102 300 136 C405 178 510 238 700 326" />
              <line className="chart-danger-line" x1="570" y1="28" x2="570" y2="334" />
            </svg>
            <div className="chart-label demand-label">AD-DRIVEN DEMAND</div>
            <div className="chart-label stock-label">INVENTORY</div>
            <div className="stockout-marker"><span>STOCKOUT RISK</span><strong>3 DAYS</strong></div>
          </div>
          <div className="forecast-summary">
            <div><span>Inventory</span><strong>37 units</strong></div>
            <div><span>Velocity</span><strong>14.2/day</strong></div>
            <div><span>Meta spend</span><strong>EGP 1,240/day</strong></div>
            <div><span>Decision</span><strong className="text-pause">PAUSE</strong></div>
          </div>
        </div>
      </div>
    </section>
  );
}
