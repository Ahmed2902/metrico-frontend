export function LandingHero() {
  return (
    <section id="top" className="clarity-hero">
      <div className="clarity-hero-glow" aria-hidden="true" />
      <div className="container-cinematic clarity-hero-grid">
        <div className="clarity-hero-copy">
          <p className="cinematic-kicker dark"><i /> Commerce intelligence for Shopify</p>
          <h1>
            <span>Shopify tells you what you have.</span>
            <span>Meta tells you how your ads perform.</span>
            <strong>Northstar tells you what to do next.</strong>
          </h1>
          <p className="clarity-hero-lede">
            Connect inventory, sales velocity, and ad performance to know when to scale, hold, reduce, or pause spend before inventory becomes the constraint.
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

        <div className="hero-decision-preview" aria-label="Example Northstar decision">
          <div className="preview-window-head">
            <div><i /><i /><i /></div>
            <span>Northstar / Decision preview</span>
            <em>LIVE</em>
          </div>
          <div className="preview-store-row">
            <div><small>PRODUCT</small><strong>Cloud Runner</strong><span>Black / 42 · RUN-BLK-42</span></div>
            <div className="preview-risk-chip">HIGH STOCKOUT RISK</div>
          </div>
          <div className="preview-signal-grid">
            <article className="preview-signal shopify-signal">
              <span>SHOPIFY</span>
              <strong>186</strong>
              <small>units on hand</small>
              <dl><div><dt>Sell-through</dt><dd>+31%</dd></div><div><dt>Coverage</dt><dd>6.8 days</dd></div></dl>
            </article>
            <article className="preview-signal meta-signal">
              <span>META</span>
              <strong>4.2×</strong>
              <small>ROAS</small>
              <dl><div><dt>Spend</dt><dd>EGP 1,950/day</dd></div><div><dt>Pressure</dt><dd>Rising</dd></div></dl>
            </article>
          </div>
          <div className="preview-reasoning">
            <span>WHY THE ANSWER CHANGED</span>
            <p>Demand is accelerating faster than available stock. At current spend, inventory reaches zero before replenishment arrives.</p>
          </div>
          <div className="preview-decision">
            <div><span>RECOMMENDED NEXT MOVE</span><strong>Reduce Meta spend 18%</strong></div>
            <button type="button">Inspect reasoning →</button>
          </div>
          <div className="preview-footer-metrics"><span><b>6.8d</b> stockout</span><span><b>11d</b> replenishment</span><span><b>EGP 18.4k</b> revenue at risk</span></div>
        </div>
      </div>
    </section>
  );
}
