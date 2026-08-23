export function LandingHero() {
  return (
    <section id="top" className="clarity-hero card-hero">
      <div className="container-cinematic card-hero-grid">
        <div className="clarity-hero-copy card-hero-copy">
          <p className="cinematic-kicker dark"><i /> Commerce intelligence for Shopify</p>
          <h1>
            <span>Inventory knows what happened.</span>
            <strong>We tell you what happens next.</strong>
          </h1>
          <p className="clarity-hero-lede">
            Forecast demand, understand advertising pressure, and know when to scale, slow down, or restock before inventory becomes the constraint.
          </p>
          <div className="cinematic-actions clarity-hero-actions">
            <a className="cinematic-button cinematic-button-primary" href="/signup">Start with Shopify <span aria-hidden="true">↗</span></a>
            <a className="cinematic-text-link dark" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
          </div>
          <div className="clarity-trust-strip" aria-label="Northstar product principles">
            <span><b>01</b> Shopify-first</span>
            <span><b>02</b> Explainable recommendations</span>
            <span><b>03</b> Read-only by default</span>
          </div>
        </div>

        <div className="northstar-showcase" aria-label="Northstar decision product preview">
          <div className="northstar-showcase-bar">
            <span className="showcase-status-dot" />
            <span>northstar / commerce decision</span>
            <strong>Cloud Runner · Black / 42</strong>
          </div>

          <div className="northstar-showcase-body">
            <div className="showcase-product-head">
              <div>
                <span>LIVE PRODUCT</span>
                <strong>Cloud Runner</strong>
                <small>Black / 42 · RUN-BLK-42</small>
              </div>
              <span className="showcase-risk-pill">High stockout risk</span>
            </div>

            <div className="showcase-source-layout">
              <article className="showcase-source showcase-source-shopify">
                <div className="showcase-source-title"><span>SHOPIFY</span><small>SUPPLY</small></div>
                <strong className="showcase-source-number">186</strong>
                <span className="showcase-source-unit">units on hand</span>
                <dl>
                  <div><dt>Sell-through</dt><dd>+31%</dd></div>
                  <div><dt>Coverage</dt><dd>6.8 days</dd></div>
                  <div><dt>Replenishment</dt><dd>11 days</dd></div>
                </dl>
              </article>

              <div className="showcase-connector" aria-hidden="true">
                <span>+</span>
              </div>

              <article className="showcase-source showcase-source-meta">
                <div className="showcase-source-title"><span>META</span><small>DEMAND</small></div>
                <strong className="showcase-source-number">4.2×</strong>
                <span className="showcase-source-unit">return on ad spend</span>
                <dl>
                  <div><dt>Spend</dt><dd>EGP 1,950/day</dd></div>
                  <div><dt>7d change</dt><dd>+24%</dd></div>
                  <div><dt>Demand pressure</dt><dd>Rising</dd></div>
                </dl>
              </article>
            </div>

            <div className="showcase-recommendation">
              <div>
                <span>NORTHSTAR DECISION</span>
                <strong>Reduce Meta spend by 18%</strong>
                <p>At the current demand rate, inventory reaches zero before replenishment arrives.</p>
              </div>
              <div className="showcase-decision-stat">
                <small>REVENUE AT RISK</small>
                <strong>EGP 18.4k</strong>
              </div>
            </div>
          </div>

          <div className="northstar-showcase-tabs" aria-hidden="true">
            <span><b>01</b> Supply</span>
            <span><b>02</b> Demand</span>
            <span className="active"><b>03</b> Decision <i /></span>
          </div>
        </div>
      </div>
    </section>
  );
}
