export function ProductShowcase() {
  return (
    <section id="product" className="section product-section">
      <div className="container-wide">
        <div className="section-heading product-heading">
          <div>
            <p className="eyebrow eyebrow-dark">The operating surface</p>
            <h2>A control room for inventory-aware advertising.</h2>
          </div>
          <p>Prioritized decisions, the reasoning behind them, and what changed since the last sync.</p>
        </div>

        <div className="app-frame">
          <aside className="app-sidebar">
            <div className="app-logo"><span className="brand-bars" aria-hidden="true"><i /><i /><i /></span><span>Northstar</span></div>
            <span className="sidebar-label">INTELLIGENCE</span>
            <nav>
              <span className="active">Overview <b>3</b></span>
              <span>Recommendations</span>
              <span>Inventory</span>
              <span>Products</span>
              <span>Ads</span>
            </nav>
            <span className="sidebar-label monitoring-label">MONITORING</span>
            <nav><span>Activity</span><span>Alerts</span></nav>
            <div className="app-store"><strong>ALPHA STORE</strong><small>● Shopify connected · Meta connected</small></div>
          </aside>

          <div className="app-main">
            <div className="app-header">
              <div><small>FRIDAY, AUG 21 · UPDATED 4 MIN AGO</small><h3>3 products need your attention.</h3><p>Prioritized by expected inventory and revenue impact.</p></div>
              <div className="sync-chip">● LIVE DATA</div>
            </div>

            <div className="app-summary">
              <div><span>Inventory risks</span><strong>3</strong><small>2 urgent</small></div>
              <div><span>Scale opportunities</span><strong>4</strong><small>+1 today</small></div>
              <div><span>Slow inventory</span><strong>EGP 42.8k</strong><small>capital tied up</small></div>
              <div><span>Lost-sales risk</span><strong>EGP 8.4k</strong><small>next 14 days</small></div>
            </div>

            <div className="app-section-head"><div><small>PRIORITIZED BY IMPACT</small><strong>Needs attention</strong></div><button type="button">View all →</button></div>

            <div className="attention-list">
              <div className="attention-row">
                <span className="status-label pause-label">PAUSE</span>
                <div className="product-cell"><strong>Classic Hoodie</strong><small>Black / XL · HOOD-BLK-XL</small></div>
                <div><small>Inventory</small><span>37 units</span></div>
                <div><small>Cover</small><span>3 days</span></div>
                <div><small>Spend</small><span>EGP 1,240/day</span></div>
                <div><small>ROAS</small><span>4.2×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label scale-label">SCALE</span>
                <div className="product-cell"><strong>Linen Shirt</strong><small>White / L · SHRT-WHT-L</small></div>
                <div><small>Inventory</small><span>143 units</span></div>
                <div><small>Cover</small><span>46 days</span></div>
                <div><small>Spend</small><span>EGP 410/day</span></div>
                <div><small>ROAS</small><span>4.8×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
              <div className="attention-row">
                <span className="status-label reduce-label">REDUCE</span>
                <div className="product-cell"><strong>Running Shoe</strong><small>Gray / 44 · RUN-GRY-44</small></div>
                <div><small>Inventory</small><span>82 units</span></div>
                <div><small>Cover</small><span>9 days</span></div>
                <div><small>Spend</small><span>EGP 760/day</span></div>
                <div><small>ROAS</small><span>3.1×</span></div>
                <button type="button">Analyze ↗</button>
              </div>
            </div>

            <div className="app-bottom-grid">
              <article className="monitor-panel">
                <div className="panel-head"><div><small>LIVE MONITORING</small><strong>What changed</strong></div><span>● LIVE</span></div>
                <div className="event-feed">
                  <div><time>14:04</time><span className="event-node" /><p><strong>Coverage compressed</strong><small>Classic Hoodie · 6 → 3 days</small></p></div>
                  <div><time>14:02</time><span className="event-node" /><p><strong>Meta spend increased</strong><small>Classic Hoodie · +18%</small></p></div>
                  <div><time>13:59</time><span className="event-node" /><p><strong>Decision changed</strong><small>Running Shoe · HOLD → REDUCE</small></p></div>
                  <div><time>13:56</time><span className="event-node" /><p><strong>Inventory synced</strong><small>12 variants updated from Shopify</small></p></div>
                </div>
              </article>

              <article className="opportunity-panel">
                <div className="panel-head"><div><small>CAPITAL EFFICIENCY</small><strong>Slow stock opportunity</strong></div><span>7 SKUs</span></div>
                <div className="opportunity-number"><span>CAPITAL SITTING STILL</span><strong>EGP 42.8k</strong></div>
                <div className="opportunity-row"><span>Linen Overshirt / Olive</span><b>61 days cover</b><em>SCALE DEMAND</em></div>
                <div className="opportunity-row"><span>Canvas Tote / Natural</span><b>74 days cover</b><em>TEST DEMAND</em></div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
