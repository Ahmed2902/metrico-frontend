export function DecisionFlow() {
  return (
    <section id="how-it-works" className="section section-light decision-flow-section">
      <div className="container-wide">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow eyebrow-dark">The missing decision layer</p>
            <h2>Your ad platform sees performance.<br />Your store sees inventory.</h2>
          </div>
          <p>We connect both sides before you make the next budget decision.</p>
        </div>

        <div className="flow-board">
          <div className="flow-source">
            <span className="flow-number">01</span>
            <span className="flow-label">SHOPIFY</span>
            <strong>What you can sell</strong>
            <ul>
              <li>Inventory</li>
              <li>Orders</li>
              <li>Variants</li>
              <li>Sales velocity</li>
            </ul>
          </div>

          <div className="flow-lines" aria-hidden="true">
            <i className="flow-line flow-line-top" />
            <i className="flow-line flow-line-bottom" />
            <span className="flow-pulse flow-pulse-a" />
            <span className="flow-pulse flow-pulse-b" />
          </div>

          <div className="flow-core">
            <span className="flow-number">03</span>
            <span className="flow-label">DECISION ENGINE</span>
            <div className="flow-core-word">ACT</div>
            <p>Inventory × demand × advertising</p>
          </div>

          <div className="flow-lines flow-lines-right" aria-hidden="true">
            <i className="flow-line flow-line-top" />
            <i className="flow-line flow-line-bottom" />
            <span className="flow-pulse flow-pulse-c" />
            <span className="flow-pulse flow-pulse-d" />
          </div>

          <div className="flow-source">
            <span className="flow-number">02</span>
            <span className="flow-label">META</span>
            <strong>What demand costs</strong>
            <ul>
              <li>Spend</li>
              <li>ROAS</li>
              <li>Campaigns</li>
              <li>Conversions</li>
            </ul>
          </div>
        </div>

        <div className="decision-rail" id="intelligence">
          <div><span className="rail-dot scale" /><strong>SCALE</strong><p>Healthy inventory. Efficient demand.</p></div>
          <div><span className="rail-dot hold" /><strong>HOLD</strong><p>Current balance is sustainable.</p></div>
          <div><span className="rail-dot reduce" /><strong>REDUCE</strong><p>Demand is closing in on supply.</p></div>
          <div><span className="rail-dot pause" /><strong>PAUSE</strong><p>Protect stock before it disappears.</p></div>
        </div>
      </div>
    </section>
  );
}
