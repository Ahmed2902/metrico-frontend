export function ProductShowcase() {
  return (
    <section id="product" className="section product-section">
      <div className="container-wide">
        <div className="section-heading product-heading">
          <div>
            <p className="eyebrow eyebrow-dark">The operating surface</p>
            <h2>See what needs action, not another dashboard to interpret.</h2>
          </div>
          <p>Risks, opportunities, and the reasoning behind each recommendation live in one merchant-facing workspace.</p>
        </div>

        <div className="app-frame">
          <aside className="app-sidebar">
            <div className="app-logo"><span className="brand-glyph" aria-hidden="true"><i /><i /><i /></span><span>Northstar</span></div>
            <div className="sidebar-section-label">WORKSPACE</div>
            <nav>
              <span className="active">Overview <b>3</b></span>
              <span>Recommendations</span>
              <span>Inventory</span>
              <span>Products</span>
              <span>Ads</span>
              <span>Activity</span>
            </nav>
            <div className="sidebar-divider" />
            <nav className="secondary-nav">
              <span>Integrations</span>
              <span>Settings</span>
            </nav>
            <div className="app-store"><i className="source-dot shopify-dot" /><div><strong>ALPHA STORE</strong><small>Shopify connected</small></div></div>
          </aside>

          <div className="app-main">
            <div className="app-header">
              <div><small>FRIDAY, AUG 21 · UPDATED 4 MIN AGO</small><h3>3 products need your attention.</h3><p>Two campaigns may create stockouts within the next 7 days.</p></div>
              <div className="app-header-actions"><span className="data-chip"><i /> SHOPIFY</span><span className="data-chip meta-chip"><i /> META</span></div>
            </div>

            <div className="app-summary">
              <div><span>Inventory risks</span><strong>3</strong><small>2 urgent</small></div>
              <div><span>Scale opportunities</span><strong>4</strong><small>+1 today</small></div>
              <div><span>Slow inventory</span><strong>EGP 42.8k</strong><small>capital tied up</small></div>
              <div><span>Projected lost sales</span><strong>EGP 8.4k</strong><small>next 14 days</small></div>
            </div>

            <div className="app-section-head"><div><small>PRIORITIZED BY IMPACT</small><strong>Needs attention</strong></div><button type="button">View all recommendations →</button></div>

            <div className="attention-list">
              <div className="attention-row">
                <span className="status-label pause-label">PAUSE</span>
                <div className="product-cell"><strong>Classic Hoodie</strong><small>Black / XL · Stockout in 3 days</small></div>
                <div><small>Inventory</small><span>37 units</span></div>
                <div><small>Velocity</small><span>14.2/day</span></div>
                <div><small>Ad spend</small><span>EGP 1,240/day</span></div>
                <div><small>ROAS</small><span>4.2×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label scale-label">SCALE</span>
                <div className="product-cell"><strong>Linen Shirt</strong><small>White / L · 46 days cover</small></div>
                <div><small>Inventory</small><span>143 units</span></div>
                <div><small>Velocity</small><span>3.1/day</span></div>
                <div><small>Ad spend</small><span>EGP 410/day</span></div>
                <div><small>ROAS</small><span>4.8×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label reduce-label">REDUCE</span>
                <div className="product-cell"><strong>Running Shoe</strong><small>Gray / 44 · 9 days cover</small></div>
                <div><small>Inventory</small><span>82 units</span></div>
                <div><small>Velocity</small><span>9.3/day</span></div>
                <div><small>Ad spend</small><span>EGP 760/day</span></div>
                <div><small>ROAS</small><span>3.1×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
            </div>

            <div className="app-lower-grid">
              <article className="mini-panel inventory-panel">
                <div className="mini-panel-head"><div><small>INVENTORY OUTLOOK</small><strong>Next 30 days</strong></div><span>12 products</span></div>
                <div className="mini-chart" aria-hidden="true">
                  <div className="mini-grid" />
                  <svg viewBox="0 0 500 170"><path className="mini-stock" d="M10 35 C110 41 155 52 220 72 C300 96 362 122 490 148" /><path className="mini-demand" d="M10 137 C105 130 170 115 240 92 C323 66 387 47 490 29" /></svg>
                </div>
                <div className="mini-legend"><span><i className="stock-key" />Inventory</span><span><i className="demand-key" />Demand</span></div>
              </article>

              <article className="mini-panel activity-panel">
                <div className="mini-panel-head"><div><small>LIVE MONITORING</small><strong>Recent activity</strong></div><span className="live-text"><i /> LIVE</span></div>
                <div className="activity-list">
                  <div><time>12m</time><p><strong>Risk increased</strong><span>Classic Hoodie moved from 6 → 3 days cover.</span></p></div>
                  <div><time>1h</time><p><strong>Scale opportunity</strong><span>Linen Shirt ROAS rose while stock stayed healthy.</span></p></div>
                  <div><time>3h</time><p><strong>Decision changed</strong><span>Running Shoe moved HOLD → REDUCE.</span></p></div>
                </div>
              </article>
            </div>
          </div>
        </div>

        <div className="opportunity-grid">
          <article className="opportunity-card scale-opportunity">
            <div><p className="eyebrow eyebrow-dark">Not just risk</p><h3>Stock can be an opportunity too.</h3><p>Find products with efficient ads and enough coverage to safely absorb more demand.</p></div>
            <div className="opportunity-signal"><span className="status-label scale-label">SCALE</span><strong>Linen Shirt</strong><small>143 units · 46 days cover · 4.8× ROAS</small><div><span>Current</span><b>EGP 410/day</b><span>Suggested</span><b>EGP 550–700/day</b></div></div>
          </article>
          <article className="opportunity-card slow-opportunity">
            <div><p className="eyebrow eyebrow-dark">Capital efficiency</p><h3>Find money sitting still.</h3><p>Surface slow-moving stock that could benefit from more demand before it turns into dead inventory.</p></div>
            <div className="capital-number"><small>CAPITAL IN SLOW STOCK</small><strong>EGP 42.8k</strong><span>across 7 SKUs</span></div>
          </article>
        </div>
      </div>
    </section>
  );
}
