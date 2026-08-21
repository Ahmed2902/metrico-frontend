export function DecisionFlow() {
  return (
    <section id="how-it-works" className="section decision-flow-section">
      <div className="container-wide">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow eyebrow-dark">The disconnect</p>
            <h2>Meta can be right about the ad and wrong about the decision.</h2>
          </div>
          <p>
            Performance without inventory context can turn a winning campaign into a stockout. We force both signals into the same decision.
          </p>
        </div>

        <div className="conflict-board">
          <article className="conflict-side meta-side">
            <div className="conflict-head"><span>META / PERFORMANCE</span><small>CLASSIC HOODIE · BLACK / XL</small></div>
            <div className="conflict-number"><span>ROAS</span><strong>4.2×</strong></div>
            <div className="conflict-facts">
              <div><span>Conversions</span><strong>+28%</strong></div>
              <div><span>Spend</span><strong>EGP 1,240/day</strong></div>
            </div>
            <div className="platform-verdict"><span>PLATFORM SIGNAL</span><strong>SCALE BUDGET ↑</strong></div>
          </article>

          <div className="conflict-center">
            <div className="decision-path-node">◆</div>
            <span>INVENTORY × DEMAND</span>
            <strong>PAUSE</strong>
            <p>Strong performance is accelerating a stockout.</p>
          </div>

          <article className="conflict-side shopify-side">
            <div className="conflict-head"><span>SHOPIFY / SUPPLY</span><small>CLASSIC HOODIE · BLACK / XL</small></div>
            <div className="conflict-number"><span>STOCK</span><strong>37</strong><em>units</em></div>
            <div className="conflict-facts">
              <div><span>Velocity</span><strong>14.2/day</strong></div>
              <div><span>Coverage</span><strong>3 days</strong></div>
            </div>
            <div className="platform-verdict"><span>STORE REALITY</span><strong>STOCKOUT IMMINENT ↓</strong></div>
          </article>
        </div>

        <div className="decision-path" id="intelligence">
          <div className="path-intro">
            <span>THE DECISION PATH</span>
            <strong>Observe → Forecast → Decide → Measure</strong>
          </div>
          <div className="path-track" aria-hidden="true">
            <i className="path-line" />
            <div><b>01</b><span>OBSERVE</span><small>Orders · stock · spend</small></div>
            <div><b>02</b><span>FORECAST</span><small>Velocity · days cover</small></div>
            <div><b>03</b><span>DECIDE</span><small>Scale · hold · reduce · pause</small></div>
            <div><b>04</b><span>MEASURE</span><small>What changed next</small></div>
          </div>
        </div>

        <div className="decision-matrix">
          <div className="matrix-copy">
            <p className="eyebrow eyebrow-dark">Four decisions, one context</p>
            <h3>Ad performance is only half the axis.</h3>
            <p>Inventory coverage changes what “good performance” should make you do.</p>
          </div>
          <div className="matrix-shell" aria-label="Decision matrix based on ad efficiency and inventory coverage">
            <span className="matrix-y">MORE STOCK ↑</span>
            <span className="matrix-x">BETTER AD PERFORMANCE →</span>
            <div className="matrix-cell matrix-hold"><small>LOWER EFFICIENCY · HEALTHY STOCK</small><strong>HOLD</strong></div>
            <div className="matrix-cell matrix-scale"><small>HIGH EFFICIENCY · HEALTHY STOCK</small><strong>SCALE</strong></div>
            <div className="matrix-cell matrix-pause"><small>LOW COVERAGE · HIGH PRESSURE</small><strong>PAUSE</strong></div>
            <div className="matrix-cell matrix-reduce"><small>SHRINKING COVERAGE · MIXED EFFICIENCY</small><strong>REDUCE</strong></div>
            <span className="matrix-node">◆</span>
          </div>
        </div>
      </div>
    </section>
  );
}
