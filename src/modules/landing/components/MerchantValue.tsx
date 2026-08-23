export function MerchantValue() {
  return (
    <>
      <section className="decision-outcomes-section">
        <div className="container-cinematic">
          <div className="decision-outcomes-head">
            <div>
              <p className="cinematic-kicker dark"><i /> One engine, four outcomes</p>
              <h2>The recommendation changes with the relationship between demand and stock.</h2>
            </div>
            <p>Northstar does not treat good ROAS as an automatic green light. It weighs ad efficiency against how much inventory runway the store has left.</p>
          </div>
          <div className="decision-outcomes-grid">
            <article className="outcome-card outcome-scale"><span>SCALE</span><strong>Demand is efficient. Inventory can support more.</strong><p>Increase spend while coverage remains healthy and the incremental demand is worth buying.</p><footer>Healthy supply · Strong efficiency</footer></article>
            <article className="outcome-card outcome-hold"><span>HOLD</span><strong>Performance and inventory are in balance.</strong><p>Keep the current budget while Northstar watches for a meaningful change in either signal.</p><footer>Balanced pressure · Stable coverage</footer></article>
            <article className="outcome-card outcome-reduce"><span>REDUCE</span><strong>Demand is outrunning the stock runway.</strong><p>Lower paid pressure before the campaign creates an avoidable inventory gap.</p><footer>Shrinking coverage · Rising demand</footer></article>
            <article className="outcome-card outcome-pause"><span>PAUSE</span><strong>Inventory is the immediate constraint.</strong><p>Stop buying demand temporarily when the next paid order is more likely to worsen a stockout.</p><footer>Critical cover · Replenishment late</footer></article>
          </div>
        </div>
      </section>

      <section className="decision-inputs-section">
        <div className="container-cinematic decision-inputs-grid">
          <div className="decision-inputs-copy">
            <p className="cinematic-kicker"><i /> What feeds the decision</p>
            <h2>Built from operating data, not a black-box score.</h2>
            <p>Northstar keeps the raw commercial facts visible so merchants can understand why a recommendation exists and which signal changed it.</p>
            <a href="#product" className="cinematic-text-link">Explore the operating surface <span>→</span></a>
          </div>
          <div className="input-source-board">
            <div className="input-source-column shopify-column">
              <span>SHOPIFY / SUPPLY</span>
              <ul><li><b>Inventory</b><em>186 units</em></li><li><b>Orders</b><em>1,284 / 30d</em></li><li><b>Sell-through</b><em>+31%</em></li><li><b>Incoming stock</b><em>11 days</em></li><li><b>Variants</b><em>Mapped by SKU</em></li></ul>
            </div>
            <div className="input-source-column meta-column">
              <span>META / DEMAND</span>
              <ul><li><b>Spend</b><em>EGP 1,950/day</em></li><li><b>ROAS</b><em>4.2×</em></li><li><b>Conversions</b><em>+28%</em></li><li><b>Campaign pressure</b><em>Rising</em></li><li><b>Trend</b><em>7d vs baseline</em></li></ul>
            </div>
            <div className="input-source-result"><span>NORTHSTAR / DECISION</span><strong>Reduce spend 18%</strong><p>Demand is healthy, but inventory reaches zero before replenishment.</p></div>
          </div>
        </div>
      </section>

      <section className="merchant-benefits-section">
        <div className="container-cinematic">
          <div className="merchant-benefits-head"><p className="cinematic-kicker dark"><i /> What merchants get</p><h2>Less time interpreting dashboards. More confidence in the next move.</h2></div>
          <div className="merchant-benefits-grid">
            <article><span>01</span><strong>Avoid preventable stockouts</strong><p>See when paid demand will outrun the inventory runway before products disappear.</p></article>
            <article><span>02</span><strong>Scale where stock is healthy</strong><p>Find products that have both efficient demand and enough coverage to absorb more spend.</p></article>
            <article><span>03</span><strong>Protect ad efficiency</strong><p>Do not keep paying to accelerate a constraint that the store cannot fulfil.</p></article>
            <article><span>04</span><strong>Know why the answer changed</strong><p>Every recommendation is tied back to the commercial signals that produced it.</p></article>
          </div>
        </div>
      </section>
    </>
  );
}
