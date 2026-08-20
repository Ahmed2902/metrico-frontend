export function DecisionFlow() {
  return (
    <section id="how-it-works" className="section section-light decision-flow-section">
      <div className="container-wide">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow eyebrow-dark">The disconnect</p>
            <h2>Great ad performance can still be the wrong signal.</h2>
          </div>
          <p>
            Meta optimizes demand. Shopify knows inventory. The expensive mistake happens when those two decisions never meet.
          </p>
        </div>

        <div className="disconnect-grid">
          <article className="disconnect-card meta-view">
            <div className="disconnect-card-head">
              <span className="source-icon">M</span>
              <div><small>META SEES</small><strong>Performance</strong></div>
            </div>
            <div className="disconnect-metric"><span>ROAS</span><strong>4.2×</strong><em>↑ strong</em></div>
            <div className="disconnect-metric"><span>Conversions</span><strong>+28%</strong><em>↑ rising</em></div>
            <div className="platform-answer"><small>PLATFORM ANSWER</small><strong>Scale budget</strong></div>
          </article>

          <div className="disconnect-bridge" aria-hidden="true">
            <span>same product</span>
            <i />
          </div>

          <article className="disconnect-card shopify-view">
            <div className="disconnect-card-head">
              <span className="source-icon">S</span>
              <div><small>SHOPIFY SEES</small><strong>Supply</strong></div>
            </div>
            <div className="disconnect-metric"><span>Inventory</span><strong>37 units</strong><em>critical</em></div>
            <div className="disconnect-metric"><span>Coverage</span><strong>3 days</strong><em>↓ falling</em></div>
            <div className="platform-answer"><small>STORE REALITY</small><strong>Stockout imminent</strong></div>
          </article>
        </div>

        <div className="decision-resolution" id="intelligence">
          <div className="resolution-copy">
            <span className="resolution-index">01 / DECISION</span>
            <h3>We add the missing context before you change spend.</h3>
            <p>Inventory × velocity × ad performance resolves into an action the merchant can actually use.</p>
          </div>
          <div className="resolution-formula" aria-label="Inventory and advertising context produces a pause recommendation">
            <div><span>37</span><small>UNITS</small></div>
            <b>×</b>
            <div><span>14.2</span><small>SOLD / DAY</small></div>
            <b>×</b>
            <div><span>4.2×</span><small>ROAS</small></div>
            <span className="formula-arrow">→</span>
            <div className="formula-answer"><small>DECISION</small><strong>PAUSE</strong></div>
          </div>
        </div>

        <div className="decision-rail">
          <div><span className="rail-dot scale" /><strong>SCALE</strong><p>Efficient ads and enough stock to absorb more demand.</p></div>
          <div><span className="rail-dot hold" /><strong>HOLD</strong><p>Demand and inventory are currently in balance.</p></div>
          <div><span className="rail-dot reduce" /><strong>REDUCE</strong><p>Demand is consuming coverage faster than planned.</p></div>
          <div><span className="rail-dot pause" /><strong>PAUSE</strong><p>Protect remaining inventory before the stockout.</p></div>
        </div>
      </div>
    </section>
  );
}
