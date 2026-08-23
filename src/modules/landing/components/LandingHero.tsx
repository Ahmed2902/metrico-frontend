export function LandingHero() {
  return (
    <section id="top" className="clarity-hero motion-hero">
      <div className="clarity-hero-glow motion-hero-glow" aria-hidden="true" />
      <div className="motion-hero-stars" aria-hidden="true" />

      <div className="container-cinematic clarity-hero-grid motion-hero-grid">
        <div className="clarity-hero-copy motion-hero-copy">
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

        <div className="motion-card-scene" aria-label="Example Northstar commerce decision">
          <div className="motion-scene-orbit orbit-one" aria-hidden="true" />
          <div className="motion-scene-orbit orbit-two" aria-hidden="true" />

          <article className="motion-main-card">
            <header>
              <div><span>NORTHSTAR / LIVE DECISION</span><strong>Cloud Runner · Black / 42</strong></div>
              <b>HIGH CONFIDENCE</b>
            </header>
            <div className="motion-main-metrics">
              <div><span>STOCK COVER</span><strong>6.8d</strong><small>186 units remaining</small></div>
              <div><span>META PRESSURE</span><strong>+24%</strong><small>spend over 7 days</small></div>
            </div>
            <div className="motion-reasoning-line">
              <span>WHY THE ANSWER CHANGED</span>
              <p>Paid demand is accelerating faster than inventory can support. Replenishment arrives after the projected stockout.</p>
            </div>
            <footer>
              <div><span>RECOMMENDED NEXT MOVE</span><strong>Reduce Meta spend 18%</strong></div>
              <button type="button">Inspect reasoning →</button>
            </footer>
          </article>

          <article className="motion-float-card motion-float-shopify">
            <span>SHOPIFY / SUPPLY</span>
            <strong>186</strong>
            <small>units on hand</small>
            <div><b>6.8d</b><em>coverage</em></div>
          </article>

          <article className="motion-float-card motion-float-meta">
            <span>META / DEMAND</span>
            <strong>4.2×</strong>
            <small>ROAS</small>
            <div><b>+24%</b><em>spend pressure</em></div>
          </article>

          <article className="motion-float-card motion-float-risk">
            <span>PROJECTED CONSTRAINT</span>
            <strong>4.2d</strong>
            <small>gap before replenishment</small>
            <div><b>EGP 18.4k</b><em>revenue at risk</em></div>
          </article>
        </div>
      </div>
    </section>
  );
}
