import "./pricing.css";
import Link from "next/link";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { PLAN_FEATURES } from "@/modules/billing/plan-content";
import { TrackedLink } from "./TrackedLink";

const plans = [
  { name: "Essentials", price: STRIDE_PRICING.essentials,
    description: "The full product for one store: your money, your stock and your ad campaigns.",
    summary: "Money statement, stock, campaign-level ad decisions, tracking fixes, visitor journeys and read-only AI access.",
    highlights: PLAN_FEATURES.ESSENTIALS },
  { name: "Pro", price: STRIDE_PRICING.pro,
    description: "For bigger brands: more people and more depth.",
    summary: "Everything in Essentials, plus ad-level reads and creatives, Product × Ads, cross-channel findings, more team seats and more recommendations.",
    highlights: PLAN_FEATURES.PRO },
] as const;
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

export function PricingSection({ standalone = false, tone = "light" }: { standalone?: boolean; tone?: "light" | "dark" } = {}) {
  const Heading = standalone ? "h1" : "h2";
  return (
    <section id="pricing" className={`metrico-pricing${tone === "dark" ? " metrico-pricing-dark" : ""}`} data-track-view="pricing_view">
      <div className="metrico-pricing-container">
        <header className="metrico-pricing-heading">
          <Heading>Two plans. Same product philosophy.</Heading>
          <p>Start with store reporting, or add ad-level depth with Pro. Shopify handles app billing.</p>
          <span className="metrico-pricing-trial">Eligible stores get a {STRIDE_PRICING.trialDays}-day trial of their selected plan, confirmed by Shopify.</span>
          {!standalone ? <Link href="/pricing">See the full pricing page <span aria-hidden="true">↗</span></Link> : null}
        </header>

        <div className="metrico-plan-grid">
          {plans.map((plan) => {
            const featured = plan.name === "Pro";
            return (
              <article className={`metrico-plan${featured ? " metrico-plan-pro" : ""}`} key={plan.name}>
                <header className="metrico-plan-heading">
                  <h3>{plan.name}</h3>
                  <span>{featured ? "For advertising insights" : "For store reporting"}</span>
                </header>
                <div className="metrico-plan-price">
                  <strong>{plan.price}</strong>
                  <span>USD<span>per 30 days</span></span>
                </div>
                <p className="metrico-plan-description">{plan.description}</p>
                <p className="metrico-plan-summary">{plan.summary}</p>
                <ul className="metrico-plan-features">
                  {plan.highlights.map((feature) => (
                    <li key={feature}>
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <TrackedLink href="/install" className="metrico-plan-cta" event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>
                  Explore plans in Shopify <span aria-hidden="true">↗</span>
                </TrackedLink>
              </article>
            );
          })}
        </div>

        <div className="metrico-comparison">
          <header className="metrico-comparison-heading">
            <div><h3>Compare features</h3><p>The same foundation. More depth with Pro.</p></div>
            <span>All plans use Shopify app billing.</span>
          </header>
          <table className="metrico-comparison-table">
            <caption className="sr-only">Metrico Essentials and Pro feature comparison</caption>
            <colgroup><col className="metrico-comparison-label" /><col /><col className="metrico-comparison-pro" /></colgroup>
            <thead><tr><th scope="col">Feature</th><th scope="col">Essentials</th><th scope="col">Pro</th></tr></thead>
            <tbody>
              {comparisonRows.map(([feature, essentials, pro], index) => (
                <tr className={index === 0 || index === 6 || index === 8 || index === 11 ? "metrico-comparison-group" : undefined} key={feature}>
                  <th scope="row">{feature}</th>
                  <td>{essentials === "—" ? <><span aria-hidden="true">—</span><span className="sr-only">Not included</span></> : essentials}</td>
                  <td>{pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="metrico-comparison-footer">
            <p>Available reporting depends on your authorized accounts and data coverage. Shopify remains the source for store revenue.</p>
            <TrackedLink href="/install" className="metrico-comparison-cta" event="pricing_cta_click" properties={{ plan: "comparison" }}>
              Explore plans in Shopify <span aria-hidden="true">↗</span>
            </TrackedLink>
          </footer>
        </div>
      </div>
    </section>
  );
}
