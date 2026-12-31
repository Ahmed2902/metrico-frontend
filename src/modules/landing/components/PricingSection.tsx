import "../landing-dark.css";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { PLAN_FEATURES } from "@/modules/billing/plan-content";
import { TrackedLink } from "./TrackedLink";

/* The plans come from the same config the app uses: PLAN_FEATURES for what is included, STRIDE_PRICING for price and trial.
   The seat and recommendation counts are lifted out of that list into the key line, so nothing is written twice. */
const SEATS = /^(\d+) team seats?$/;
const RECOMMENDATIONS = /^Top recommendations \((\d+)\)$/;

function planOf(name: string, price: string, features: readonly string[]) {
  const seats = features.map((f) => f.match(SEATS)?.[1]).find(Boolean);
  const recommendations = features.map((f) => f.match(RECOMMENDATIONS)?.[1]).find(Boolean);
  const key = [seats ? `${seats} team seats` : null, recommendations ? `${recommendations} top recommendations` : null].filter(Boolean).join(" · ");
  return { name, price, key, checklist: features.filter((f) => !SEATS.test(f) && !RECOMMENDATIONS.test(f)) };
}

const plans = [
  planOf("Essentials", STRIDE_PRICING.essentials, PLAN_FEATURES.ESSENTIALS),
  planOf("Pro", STRIDE_PRICING.pro, PLAN_FEATURES.PRO),
];

const comparisonRows = [
  ["Money statement, stock and restock, costs", "Included", "Included"],
  ["Ad spend, ROAS and decisions, every channel (campaign level)", "Included", "Included"],
  ["Storefront sessions, visitor journeys, advanced attribution", "Included", "Included"],
  ["Server-side conversions to every configured channel", "Included", "Included"],
  ["Read-only AI assistant access", "Included", "Included"],
  ["Top recommendations", "10", "50"],
  ["Team seats", "3", "10"],
  ["Ad-level reads, creatives, ad exposure, Product × Ads", "—", "Included"],
  ["Cross-channel findings", "—", "Included"],
] as const;

function CheckCircle() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="m6.5 10.2 2.3 2.3 4.7-4.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PricingSection() {
  return (
    <section id="pricing" className="lp-pricing" data-track-view="pricing_view" aria-labelledby="pricing-title">
      <div className="lp-container">
        <header className="lp-pricing-head" data-reveal>
          <h2 id="pricing-title">Two plans. That’s it.</h2>
          <p>Pick a plan. Shopify handles app billing.</p>
          <span className="lp-pricing-trial">Eligible stores get a {STRIDE_PRICING.trialDays}-day trial of their selected plan, confirmed by Shopify.</span>
        </header>

        <div className="lp-plan-grid" data-reveal>
          {plans.map((plan) => (
            <article className="lp-plan" key={plan.name} data-active={plan.name === "Pro" || undefined} aria-labelledby={`plan-${plan.name}`}>
              <h3 id={`plan-${plan.name}`}>{plan.name}</h3>
              <div className="lp-plan-price">
                <strong>{plan.price}</strong>
                <span>USD / 30 days</span>
              </div>
              <hr className="lp-plan-rule" />
              <p className="lp-plan-key">{plan.key}</p>
              <hr className="lp-plan-rule" />
              <ul className="lp-plan-list">
                {plan.checklist.map((feature) => <li key={feature}><CheckCircle /><span>{feature}</span></li>)}
              </ul>
              <TrackedLink href="/install" className="lp-btn lp-btn-primary" event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>
                Install on Shopify
              </TrackedLink>
            </article>
          ))}
        </div>

        <details className="lp-compare" data-reveal>
          <summary>Compare plans</summary>
          <table className="lp-compare-table">
            <caption className="lp-sr">Metrico Essentials and Pro feature comparison</caption>
            <thead><tr><th scope="col">Feature</th><th scope="col">Essentials</th><th scope="col">Pro</th></tr></thead>
            <tbody>
              {comparisonRows.map(([feature, essentials, pro]) => (
                <tr key={feature}>
                  <th scope="row">{feature}</th>
                  <td>{essentials === "—" ? <><span aria-hidden="true">—</span><span className="lp-sr">Not included</span></> : essentials}</td>
                  <td>{pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="lp-compare-note">Available reporting depends on your authorized accounts and data coverage. Shopify remains the source for store revenue.</p>
        </details>
      </div>
    </section>
  );
}
