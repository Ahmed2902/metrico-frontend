export function ProductShowcase() {
  return (
    <section id="product" className="section section-light product-section">
      <div className="container-wide">
        <div className="section-heading product-heading">
          <p className="eyebrow eyebrow-dark">The product</p>
          <h2>Your store, viewed through the lens of demand.</h2>
          <p>One surface for inventory risk, scale opportunities, and the reasons behind every recommendation.</p>
        </div>

        <div className="app-frame">
          <aside className="app-sidebar">
            <div className="app-logo"><span className="brand-bars" aria-hidden="true"><i /><i /><i /></span><span>Northstar</span></div>
            <nav>
              <span className="active">Overview</span>
              <span>Recommendations</span>
              <span>Inventory</span>
              <span>Products</span>
              <span>Ads</span>
              <span>Activity</span>
            </nav>
            <div className="app-store">ALPHA STORE<br /><small>Shopify connected</small></div>
          </aside>

          <div className="app-main">
            <div className="app-header">
              <div><small>FRIDAY, AUG 21</small><h3>3 products need your attention.</h3></div>
              <div className="sync-chip">● LIVE DATA</div>
            </div>
            <div className="app-summary">
              <div><span>Inventory risks</span><strong>3</strong></div>
              <div><span>Scale opportunities</span><strong>4</strong></div>
              <div><span>Slow inventory</span><strong>EGP 42.8k</strong></div>
            </div>
            <div className="attention-list">
              <div className="attention-row">
                <span className="status-label pause-label">PAUSE</span>
                <div><strong>Classic Hoodie</strong><small>Black / XL · Stockout in 3 days</small></div>
                <span>37 units</span><span>14.2/day</span><span>EGP 1,240/day</span><span>4.2×</span>
                <button type="button">View analysis ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label scale-label">SCALE</span>
                <div><strong>Linen Shirt</strong><small>White / L · 46 days cover</small></div>
                <span>143 units</span><span>3.1/day</span><span>EGP 410/day</span><span>4.8×</span>
                <button type="button">View analysis ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label reduce-label">REDUCE</span>
                <div><strong>Running Shoe</strong><small>Gray / 44 · 9 days cover</small></div>
                <span>82 units</span><span>9.3/day</span><span>EGP 760/day</span><span>3.1×</span>
                <button type="button">View analysis ↗</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
