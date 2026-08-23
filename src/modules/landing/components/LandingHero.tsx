import { DecisionNetwork } from "./DecisionNetwork";

export function LandingHero() {
  return (
    <section id="top" className="cinematic-hero">
      <div className="cinematic-noise" aria-hidden="true" />
      <div className="cinematic-stars" aria-hidden="true" />

      <div className="container-cinematic cinematic-hero-grid">
        <div className="cinematic-hero-copy">
          <p className="cinematic-kicker"><i /> Built for Shopify commerce teams</p>
          <h1>
            Know what demand
            <span>does next.</span>
          </h1>
          <p className="cinematic-hero-lede">
            Connect inventory, sales velocity, and advertising pressure so the next budget decision reflects what your store can actually support.
          </p>

          <div className="cinematic-actions">
            <a className="cinematic-button cinematic-button-primary" href="/signup">
              Start with Shopify <span aria-hidden="true">↗</span>
            </a>
            <a className="cinematic-text-link" href="#decision-network">
              See how it works <span aria-hidden="true">→</span>
            </a>
          </div>

          <div className="cinematic-trust-row" aria-label="Product principles">
            <span><i /> Shopify-first</span>
            <span><i /> Read-only recommendations</span>
            <span><i /> Explainable decisions</span>
          </div>
        </div>

        <div className="cinematic-hero-visual">
          <DecisionNetwork variant="hero" />
        </div>
      </div>

      <div className="cinematic-hero-ticker" aria-hidden="true">
        <div>
          <span>ORDER VELOCITY +24%</span><i />
          <span>PAID DEMAND +17%</span><i />
          <span>STOCK COVER 6.8 DAYS</span><i />
          <span>RECOMMENDATION UPDATED</span><i />
          <span>REVENUE RISK RECALCULATED</span>
        </div>
      </div>
    </section>
  );
}
