import { DecisionNetwork } from "./DecisionNetwork";

export function DecisionFlow() {
  return (
    <>
      <section className="kinetic-statement" aria-label="Product thesis">
        <div className="kinetic-line kinetic-line-one">ADS CREATE DEMAND.</div>
        <div className="kinetic-line kinetic-line-two">INVENTORY SETS THE LIMIT.</div>
        <div className="kinetic-line kinetic-line-three">NORTHSTAR CONNECTS THE DECISION.</div>
      </section>

      <section id="how-it-works" className="systems-collision-section">
        <div className="container-cinematic systems-collision-grid">
          <div className="systems-copy">
            <p className="cinematic-kicker dark"><i /> Two systems. One outcome.</p>
            <h2>Your ads and inventory should not make decisions separately.</h2>
            <p>
              A strong campaign can still be the wrong thing to scale. Northstar puts supply and paid-demand signals into the same operating picture before it recommends the next move.
            </p>
          </div>

          <div className="systems-collision" aria-label="Shopify and Meta signals converging into one decision">
            <div className="system-source system-source-shopify">
              <span className="system-source-brand">SHOPIFY</span>
              <dl>
                <div><dt>Orders</dt><dd>1,284</dd></div>
                <div><dt>Inventory</dt><dd>186</dd></div>
                <div><dt>Velocity</dt><dd>+24%</dd></div>
              </dl>
            </div>

            <div className="collision-path path-left" aria-hidden="true"><i /><i /><i /></div>
            <div className="collision-core" aria-hidden="true"><span>◆</span><small>DECIDE</small></div>
            <div className="collision-path path-right" aria-hidden="true"><i /><i /><i /></div>

            <div className="system-source system-source-meta">
              <span className="system-source-brand">META ADS</span>
              <dl>
                <div><dt>Spend</dt><dd>EGP 1,950</dd></div>
                <div><dt>ROAS</dt><dd>3.1×</dd></div>
                <div><dt>Pressure</dt><dd>Rising</dd></div>
              </dl>
            </div>

            <div className="collision-outcomes">
              <div><span>DEMAND FORECAST</span><strong>+17%</strong></div>
              <div><span>STOCKOUT RISK</span><strong>6.8 days</strong></div>
              <div className="featured"><span>NEXT MOVE</span><strong>Reduce spend 18%</strong></div>
            </div>
          </div>
        </div>
      </section>

      <section id="decision-network" className="network-stage-section">
        <div className="network-stage-copy container-cinematic">
          <p className="cinematic-kicker"><i /> Commerce intelligence</p>
          <h2>Thousands of signals.<br /><span>One decision.</span></h2>
          <p>
            Orders, stock, paid demand, traffic, velocity, and seasonality continuously change the answer. The decision network turns those changes into a recommendation you can inspect before acting.
          </p>
        </div>
        <div className="network-stage-visual">
          <DecisionNetwork variant="stage" />
        </div>
      </section>
    </>
  );
}
