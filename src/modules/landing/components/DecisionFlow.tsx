import { DecisionNetwork } from "./DecisionNetwork";

export function DecisionFlow() {
  return (
    <>
      <section id="how-it-works" className="problem-story-section">
        <div className="container-cinematic">
          <div className="problem-story-head">
            <div>
              <p className="cinematic-kicker dark"><i /> The problem</p>
              <h2>Ad performance can be right and the business decision can still be wrong.</h2>
            </div>
            <p>Meta optimizes demand. Shopify tracks supply. Northstar asks whether the demand you are buying is safe for the inventory you actually have.</p>
          </div>

          <div className="problem-story-grid">
            <article className="problem-card problem-card-blue">
              <span className="problem-step">01 / META</span>
              <strong>Ads look excellent.</strong>
              <div className="problem-number">4.2× <small>ROAS</small></div>
              <p>Conversions are rising and the campaign appears ready to scale.</p>
              <footer><span>Platform signal</span><b>SCALE BUDGET ↑</b></footer>
            </article>
            <article className="problem-card problem-card-sand">
              <span className="problem-step">02 / SHOPIFY</span>
              <strong>Inventory is disappearing.</strong>
              <div className="problem-number">6.8 <small>days cover</small></div>
              <p>Sell-through has accelerated and replenishment will not arrive for 11 days.</p>
              <footer><span>Store reality</span><b>STOCKOUT AHEAD</b></footer>
            </article>
            <article className="problem-card problem-card-green">
              <span className="problem-step">03 / NORTHSTAR</span>
              <strong>The decision changes.</strong>
              <div className="problem-number">−18% <small>spend</small></div>
              <p>Protect the remaining inventory now, then scale again when supply can support it.</p>
              <footer><span>Recommended move</span><b>REDUCE SPEND →</b></footer>
            </article>
          </div>
        </div>
      </section>

      <section id="decision-network" className="network-stage-section clarity-network-section">
        <div className="container-cinematic network-stage-intro-grid">
          <div className="network-stage-copy">
            <p className="cinematic-kicker"><i /> Decision network</p>
            <h2>Two systems show signals.<br /><span>Northstar connects the decision.</span></h2>
          </div>
          <p className="network-stage-lede">Orders, stock, ad spend, traffic, velocity, and seasonality continuously change the answer. The network turns those changes into one recommendation you can inspect before acting.</p>
        </div>
        <div className="network-stage-visual">
          <DecisionNetwork variant="stage" />
        </div>
        <div className="container-cinematic network-output-strip">
          <span><small>DEMAND FORECAST</small><strong>+17%</strong></span>
          <span><small>STOCKOUT RISK</small><strong>6.8 days</strong></span>
          <span><small>REVENUE AT RISK</small><strong>EGP 18.4k</strong></span>
          <span className="featured"><small>NEXT MOVE</small><strong>Reduce spend 18%</strong></span>
        </div>
      </section>
    </>
  );
}
