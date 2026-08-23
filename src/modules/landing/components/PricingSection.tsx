import { TrackedLink } from "./TrackedLink";

const plans = [
  {
    name: "Starter",
    price: "$49",
    note: "For growing Shopify stores starting to connect inventory and paid acquisition.",
    featured: false,
    features: ["1 Shopify store", "1 Meta ad account", "Shopify commerce + inventory sync", "Product-to-ad mapping", "Forecasting + inventory risk", "Campaign + creative intelligence", "Explainable recommendations"],
  },
  {
    name: "Growth",
    price: "$149",
    note: "For performance teams managing larger catalogs, more spend, and more acquisition complexity.",
    featured: true,
    features: ["Everything in Starter", "Up to 3 Shopify stores", "Multiple ad accounts", "Longer history + higher data limits", "More frequent intelligence refresh", "Cross-product allocation views", "Team access + priority support"],
  },
] as const;

export function PricingSection() {
  return (
    <section id="pricing" className="nl-pricing" data-track-view="pricing_view">
      <div className="container-landing">
        <header className="nl-section-head nl-section-head-dark">
          <p className="landing-kicker"><i /> Pricing</p>
          <h2>The intelligence should not disappear<br /><span>behind the higher plan.</span></h2>
          <p>Both plans are built around the same core decision model. Growth increases operating limits, account complexity, history, refresh frequency, and team capacity.</p>
        </header>
        <div className="nl-pricing-grid">
          {plans.map((plan) => (
            <article className={plan.featured ? "is-featured" : ""} key={plan.name}>
              <div className="nl-plan-head">
                <div><span>{plan.featured ? "MOST CAPABLE" : "START HERE"}</span><h3>{plan.name}</h3></div>
                {plan.featured ? <b>GROWTH</b> : null}
              </div>
              <div className="nl-price"><strong>{plan.price}</strong><span>/ month</span></div>
              <p>{plan.note}</p>
              <ul>{plan.features.map((feature) => <li key={feature}><span>✓</span>{feature}</li>)}</ul>
              <TrackedLink href="/signup" className={`landing-button ${plan.featured ? "landing-button-light" : "landing-button-dark"}`} event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>
                Start with {plan.name} <span aria-hidden="true">↗</span>
              </TrackedLink>
            </article>
          ))}
        </div>
        <p className="nl-pricing-footnote">TikTok capabilities become available in each plan as the production integration rolls out. Billing, limits, and entitlements must match these public plan promises before paid launch.</p>
      </div>
    </section>
  );
}
