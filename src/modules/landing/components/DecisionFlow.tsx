export function DecisionFlow() {
  return (
    <section id="how-it-works" className="chapter-story-section">
      <div className="container-cinematic">
        <header className="chapter-story-heading">
          <div>
            <p className="cinematic-kicker dark"><i /> Why Northstar exists</p>
            <h2>Good ad performance can still create a bad business outcome.</h2>
          </div>
          <p>Shopify knows supply. Ad platforms know paid demand. Northstar makes the decision only after both sides are in the same picture.</p>
        </header>

        <div className="chapter-stack">
          <article className="chapter-card chapter-card-dark">
            <div className="chapter-copy">
              <span>01 / ONE CAMPAIGN, TWO TRUTHS</span>
              <h3>Your campaign wants more budget. Your inventory wants more time.</h3>
              <p>A 4.2× ROAS looks like a green light until you see that the same demand is compressing stock cover below the replenishment window.</p>
              <a href="#forecast">See the forecast <span aria-hidden="true">↗</span></a>
            </div>

            <div className="chapter-comparison" aria-label="Meta and Shopify signals compared">
              <div className="chapter-platform-card chapter-platform-meta">
                <div className="chapter-platform-label"><span>META</span><small>DEMAND</small></div>
                <strong>4.2×</strong>
                <p>Campaign efficiency remains strong.</p>
                <dl>
                  <div><dt>Spend</dt><dd>EGP 1,950/day</dd></div>
                  <div><dt>7d change</dt><dd>+24%</dd></div>
                </dl>
                <footer><span>PLATFORM SIGNAL</span><b>Scale budget ↑</b></footer>
              </div>

              <div className="chapter-platform-card chapter-platform-shopify">
                <div className="chapter-platform-label"><span>SHOPIFY</span><small>SUPPLY</small></div>
                <strong>6.8d</strong>
                <p>Coverage ends before incoming stock arrives.</p>
                <dl>
                  <div><dt>Inventory</dt><dd>186 units</dd></div>
                  <div><dt>Replenishment</dt><dd>11 days</dd></div>
                </dl>
                <footer><span>STORE REALITY</span><b>Stockout ahead</b></footer>
              </div>

              <div className="chapter-decision-card">
                <span>NORTHSTAR</span>
                <strong>Reduce spend 18%</strong>
                <small>Protect coverage until replenishment.</small>
              </div>
            </div>
          </article>

          <article id="decision-network" className="chapter-card chapter-card-blue">
            <div className="chapter-copy">
              <span>02 / THE DECISION RUNWAY</span>
              <h3>Watch the answer change as the store changes.</h3>
              <p>No globe, no abstract AI metaphor. Just the sequence that matters: spend changes demand, demand changes coverage, coverage changes the action.</p>
              <a href="#product">See it in the product <span aria-hidden="true">↗</span></a>
            </div>

            <div className="decision-runway" aria-label="Decision runway from ad spend to recommendation">
              <div className="runway-track" aria-hidden="true"><i /></div>

              <div className="runway-step">
                <span>01</span>
                <small>META SPEND</small>
                <strong>+24%</strong>
                <p>Paid pressure rises.</p>
              </div>
              <div className="runway-step">
                <span>02</span>
                <small>FORECAST DEMAND</small>
                <strong>+17%</strong>
                <p>Expected velocity moves up.</p>
              </div>
              <div className="runway-step">
                <span>03</span>
                <small>STOCK COVER</small>
                <strong>6.8d</strong>
                <p>Supply becomes the constraint.</p>
              </div>
              <div className="runway-step runway-step-action">
                <span>04</span>
                <small>NEXT MOVE</small>
                <strong>−18%</strong>
                <p>Reduce spend until stock arrives.</p>
              </div>

              <div className="runway-result">
                <span>DECISION UPDATED</span>
                <strong>Scale later. Protect inventory now.</strong>
                <small>High confidence · based on current Shopify + Meta signals</small>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
